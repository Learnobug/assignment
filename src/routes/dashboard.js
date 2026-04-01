const express = require("express");
const { query } = require("express-validator");
const authenticate = require("../middleware/auth");
const validate = require("../middleware/validate");
const prisma = require("../utils/prisma");

const router = express.Router();

router.use(authenticate);

// GET /api/dashboard/summary - overall financial summary
router.get("/summary", async (req, res, next) => {
  try {
    const baseWhere = { isDeleted: false };

    const [incomeResult, expenseResult] = await Promise.all([
      prisma.financialRecord.aggregate({
        where: { ...baseWhere, type: "INCOME" },
        _sum: { amount: true },
        _count: true,
      }),
      prisma.financialRecord.aggregate({
        where: { ...baseWhere, type: "EXPENSE" },
        _sum: { amount: true },
        _count: true,
      }),
    ]);

    const totalIncome = incomeResult._sum.amount || 0;
    const totalExpense = expenseResult._sum.amount || 0;

    res.json({
      totalIncome,
      totalExpenses: totalExpense,
      netBalance: totalIncome - totalExpense,
      totalRecords: incomeResult._count + expenseResult._count,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/category-breakdown - totals grouped by category
router.get("/category-breakdown", async (req, res, next) => {
  try {
    const breakdown = await prisma.financialRecord.groupBy({
      by: ["category", "type"],
      where: { isDeleted: false },
      _sum: { amount: true },
      _count: true,
      orderBy: { _sum: { amount: "desc" } },
    });

    const result = breakdown.map((item) => ({
      category: item.category,
      type: item.type,
      total: item._sum.amount,
      count: item._count,
    }));

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/monthly-trends - monthly income vs expense
router.get(
  "/monthly-trends",
  [
    query("year")
      .optional()
      .isInt({ min: 2000, max: 2100 })
      .withMessage("Year must be between 2000 and 2100"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const year = parseInt(req.query.year) || new Date().getFullYear();

      const startDate = new Date(`${year}-01-01`);
      const endDate = new Date(`${year}-12-31T23:59:59`);

      const records = await prisma.financialRecord.findMany({
        where: {
          isDeleted: false,
          date: { gte: startDate, lte: endDate },
        },
        select: { amount: true, type: true, date: true },
      });

      // aggregate by month manually since prisma doesnt have date_trunc
      const months = {};
      for (let m = 0; m < 12; m++) {
        months[m] = { month: m + 1, income: 0, expense: 0 };
      }

      for (const rec of records) {
        const m = rec.date.getMonth();
        if (rec.type === "INCOME") {
          months[m].income += rec.amount;
        } else {
          months[m].expense += rec.amount;
        }
      }

      // round values and add net
      const trends = Object.values(months).map((m) => ({
        month: m.month,
        income: Math.round(m.income * 100) / 100,
        expense: Math.round(m.expense * 100) / 100,
        net: Math.round((m.income - m.expense) * 100) / 100,
      }));

      res.json({ year, trends });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/dashboard/recent - last 10 transactions
router.get("/recent", async (req, res, next) => {
  try {
    const records = await prisma.financialRecord.findMany({
      where: { isDeleted: false },
      orderBy: { date: "desc" },
      take: 10,
      include: {
        user: { select: { id: true, name: true } },
      },
    });

    res.json(records);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
