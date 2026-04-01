const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // clear existing data
  await prisma.financialRecord.deleteMany();
  await prisma.user.deleteMany();

  const hashedPassword = await bcrypt.hash("password123", 10);

  // create users
  const admin = await prisma.user.create({
    data: {
      name: "Rahul Sharma",
      email: "admin@example.com",
      password: hashedPassword,
      role: "ADMIN",
    },
  });

  const analyst = await prisma.user.create({
    data: {
      name: "Priya Patel",
      email: "analyst@example.com",
      password: hashedPassword,
      role: "ANALYST",
    },
  });

  const viewer = await prisma.user.create({
    data: {
      name: "Amit Kumar",
      email: "viewer@example.com",
      password: hashedPassword,
      role: "VIEWER",
    },
  });

  console.log("Created users:", { admin: admin.id, analyst: analyst.id, viewer: viewer.id });

  // sample financial records
  const categories = ["Salary", "Freelance", "Rent", "Groceries", "Utilities", "Travel", "Marketing", "Software"];
  const records = [
    { amount: 85000, type: "INCOME", category: "Salary", date: "2025-01-15", description: "Monthly salary - January" },
    { amount: 15000, type: "INCOME", category: "Freelance", date: "2025-01-20", description: "Web development project" },
    { amount: 25000, type: "EXPENSE", category: "Rent", date: "2025-01-05", description: "Office rent for January" },
    { amount: 8500, type: "EXPENSE", category: "Groceries", date: "2025-01-10", description: "Monthly groceries" },
    { amount: 3200, type: "EXPENSE", category: "Utilities", date: "2025-01-12", description: "Electricity and water bill" },
    { amount: 85000, type: "INCOME", category: "Salary", date: "2025-02-15", description: "Monthly salary - February" },
    { amount: 12000, type: "EXPENSE", category: "Travel", date: "2025-02-18", description: "Client meeting travel" },
    { amount: 5000, type: "EXPENSE", category: "Software", date: "2025-02-20", description: "Annual software subscriptions" },
    { amount: 25000, type: "EXPENSE", category: "Rent", date: "2025-02-05", description: "Office rent for February" },
    { amount: 20000, type: "INCOME", category: "Freelance", date: "2025-02-25", description: "Mobile app design project" },
    { amount: 85000, type: "INCOME", category: "Salary", date: "2025-03-15", description: "Monthly salary - March" },
    { amount: 7500, type: "EXPENSE", category: "Marketing", date: "2025-03-10", description: "Social media ad campaign" },
    { amount: 25000, type: "EXPENSE", category: "Rent", date: "2025-03-05", description: "Office rent for March" },
    { amount: 9000, type: "EXPENSE", category: "Groceries", date: "2025-03-08", description: "Monthly groceries" },
    { amount: 30000, type: "INCOME", category: "Freelance", date: "2025-03-22", description: "API integration project" },
  ];

  for (const rec of records) {
    await prisma.financialRecord.create({
      data: {
        ...rec,
        date: new Date(rec.date),
        createdBy: admin.id,
      },
    });
  }

  console.log(`Created ${records.length} financial records`);
  console.log("\nSeed complete! You can login with:");
  console.log("  Admin:   admin@example.com / password123");
  console.log("  Analyst: analyst@example.com / password123");
  console.log("  Viewer:  viewer@example.com / password123");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
