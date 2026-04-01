const express = require("express");
const { body, param, query } = require("express-validator");
const authenticate = require("../middleware/auth");
const authorize = require("../middleware/rbac");
const validate = require("../middleware/validate");
const prisma = require("../utils/prisma");

const router = express.Router();

router.use(authenticate);

// GET /api/records - list records with optional filters
// available to all roles
router.get(
  "/",
  [
    query("page").optional().isInt({ min: 1 }).withMessage("Page must be >= 1"),
    query("limit")
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage("Limit must be 1-100"),
    query("type")
      .optional()
      .isIn(["INCOME", "EXPENSE"])
      .withMessage("Type must be INCOME or EXPENSE"),
    query("category")
      .optional()
      .trim()
      .notEmpty()
      .withMessage("Category cannot be empty"),
    query("startDate")
      .optional()
      .isISO8601()
      .withMessage("startDate must be a valid date"),
    query("endDate")
      .optional()
      .isISO8601()
      .withMessage("endDate must be a valid date"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 20;
      const skip = (page - 1) * limit;

      // build where clause based on filters
      const where = { isDeleted: false };

      if (req.query.type) {
        where.type = req.query.type;
      }
      if (req.query.category) {
        where.category = { contains: req.query.category, mode: "insensitive" };
      }
      if (req.query.startDate || req.query.endDate) {
        where.date = {};
        if (req.query.startDate) where.date.gte = new Date(req.query.startDate);
        if (req.query.endDate) where.date.lte = new Date(req.query.endDate);
      }

      const [records, total] = await Promise.all([
        prisma.financialRecord.findMany({
          where,
          skip,
          take: limit,
          orderBy: { date: "desc" },
          include: {
            user: {
              select: { id: true, name: true },
            },
          },
        }),
        prisma.financialRecord.count({ where }),
      ]);

      res.json({
        data: records,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/records/:id - get single record
router.get(
  "/:id",
  [param("id").isInt().withMessage("Invalid record ID")],
  validate,
  async (req, res, next) => {
    try {
      const record = await prisma.financialRecord.findFirst({
        where: { id: parseInt(req.params.id), isDeleted: false },
        include: {
          user: { select: { id: true, name: true } },
        },
      });

      if (!record) {
        return res.status(404).json({ error: "Record not found" });
      }
      res.json(record);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/records - create new record (admin only)
router.post(
  "/",
  authorize("ADMIN"),
  [
    body("amount")
      .isFloat({ gt: 0 })
      .withMessage("Amount must be a positive number"),
    body("type")
      .isIn(["INCOME", "EXPENSE"])
      .withMessage("Type must be INCOME or EXPENSE"),
    body("category").trim().notEmpty().withMessage("Category is required"),
    body("date").isISO8601().withMessage("Valid date is required"),
    body("description")
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage("Description too long"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { amount, type, category, date, description } = req.body;

      const record = await prisma.financialRecord.create({
        data: {
          amount: parseFloat(amount),
          type,
          category,
          date: new Date(date),
          description: description || null,
          createdBy: req.user.id,
        },
      });

      res.status(201).json(record);
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/records/:id - update record (admin only)
router.put(
  "/:id",
  authorize("ADMIN"),
  [
    param("id").isInt().withMessage("Invalid record ID"),
    body("amount")
      .optional()
      .isFloat({ gt: 0 })
      .withMessage("Amount must be a positive number"),
    body("type")
      .optional()
      .isIn(["INCOME", "EXPENSE"])
      .withMessage("Type must be INCOME or EXPENSE"),
    body("category")
      .optional()
      .trim()
      .notEmpty()
      .withMessage("Category cannot be empty"),
    body("date").optional().isISO8601().withMessage("Valid date is required"),
    body("description")
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage("Description too long"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const recordId = parseInt(req.params.id);

      // check it exists
      const existing = await prisma.financialRecord.findFirst({
        where: { id: recordId, isDeleted: false },
      });
      if (!existing) {
        return res.status(404).json({ error: "Record not found" });
      }

      const updateData = {};
      if (req.body.amount !== undefined)
        updateData.amount = parseFloat(req.body.amount);
      if (req.body.type) updateData.type = req.body.type;
      if (req.body.category) updateData.category = req.body.category;
      if (req.body.date) updateData.date = new Date(req.body.date);
      if (req.body.description !== undefined)
        updateData.description = req.body.description;

      const updated = await prisma.financialRecord.update({
        where: { id: recordId },
        data: updateData,
      });

      res.json(updated);
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/records/:id - soft delete (admin only)
router.delete(
  "/:id",
  authorize("ADMIN"),
  [param("id").isInt().withMessage("Invalid record ID")],
  validate,
  async (req, res, next) => {
    try {
      const recordId = parseInt(req.params.id);

      const existing = await prisma.financialRecord.findFirst({
        where: { id: recordId, isDeleted: false },
      });
      if (!existing) {
        return res.status(404).json({ error: "Record not found" });
      }

      await prisma.financialRecord.update({
        where: { id: recordId },
        data: { isDeleted: true },
      });

      res.json({ message: "Record deleted successfully" });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
