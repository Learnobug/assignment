const express = require("express");
const bcrypt = require("bcryptjs");
const { body, param } = require("express-validator");
const authenticate = require("../middleware/auth");
const authorize = require("../middleware/rbac");
const validate = require("../middleware/validate");
const prisma = require("../utils/prisma");

const router = express.Router();

// all user routes need auth
router.use(authenticate);

// GET /api/users - list all users (admin only)
router.get("/", authorize("ADMIN"), async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(users);
  } catch (err) {
    next(err);
  }
});

// GET /api/users/me - get current user profile
router.get("/me", async (req, res) => {
  const { id, name, email, role, isActive, createdAt } = req.user;
  res.json({ id, name, email, role, isActive, createdAt });
});

// GET /api/users/:id - get user by id (admin only)
router.get(
  "/:id",
  authorize("ADMIN"),
  [param("id").isInt().withMessage("Invalid user ID")],
  validate,
  async (req, res, next) => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: parseInt(req.params.id) },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json(user);
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/users/:id/role - change user role (admin only)
router.put(
  "/:id/role",
  authorize("ADMIN"),
  [
    param("id").isInt().withMessage("Invalid user ID"),
    body("role")
      .isIn(["ADMIN", "ANALYST", "VIEWER"])
      .withMessage("Role must be ADMIN, ANALYST, or VIEWER"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const userId = parseInt(req.params.id);

      // prevent admin from changing their own role
      if (userId === req.user.id) {
        return res
          .status(400)
          .json({ error: "Cannot change your own role" });
      }

      const user = await prisma.user.update({
        where: { id: userId },
        data: { role: req.body.role },
        select: { id: true, name: true, email: true, role: true },
      });
      res.json(user);
    } catch (err) {
      if (err.code === "P2025") {
        return res.status(404).json({ error: "User not found" });
      }
      next(err);
    }
  }
);

// PATCH /api/users/:id/status - activate/deactivate user (admin only)
router.patch(
  "/:id/status",
  authorize("ADMIN"),
  [
    param("id").isInt().withMessage("Invalid user ID"),
    body("isActive").isBoolean().withMessage("isActive must be a boolean"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const userId = parseInt(req.params.id);

      if (userId === req.user.id) {
        return res
          .status(400)
          .json({ error: "Cannot deactivate your own account" });
      }

      const user = await prisma.user.update({
        where: { id: userId },
        data: { isActive: req.body.isActive },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
        },
      });
      res.json(user);
    } catch (err) {
      if (err.code === "P2025") {
        return res.status(404).json({ error: "User not found" });
      }
      next(err);
    }
  }
);

module.exports = router;
