import { PrismaClient } from "../src/generated/prisma";

const prisma = new PrismaClient();

// Approval threshold mirrored from governance policy seed (PLAN.md §5/§8).
const THRESHOLD = 500;

// Demo actor emails (PLAN.md §6/§10).
const AGENT = "agent@example.com";
const MANAGER = "manager@example.com";

// ---------------------------------------------------------------------------
// Deterministic data. Everything below is fixed so re-running the seed always
// produces the same demo state. No RNG, no faker — just believable fake data.
// ---------------------------------------------------------------------------

// Fixed reference date so "created_at" values are stable relative to each other.
// Using a concrete instant keeps the seed deterministic regardless of run time.
const NOW = new Date("2024-06-15T12:00:00.000Z");

function daysAgo(days: number, hour = 9, minute = 0): Date {
  const d = new Date(NOW);
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hour, minute, 0, 0);
  return d;
}

type TxnSeed = {
  amount: string;
  merchant: string;
  daysAgo: number;
};

type CustomerSeed = {
  name: string;
  email: string;
  accountNumber: string; // stored in full (16 digits), masked at render
  balance: string;
  transactions: TxnSeed[];
};

const customers: CustomerSeed[] = [
  {
    name: "Olivia Bennett",
    email: "olivia.bennett@gmail.com",
    accountNumber: "4539115700084482",
    balance: "2841.55",
    transactions: [
      { amount: "129.99", merchant: "Nordstrom", daysAgo: 4 },
      { amount: "642.00", merchant: "Apple Store", daysAgo: 11 },
      { amount: "38.47", merchant: "Whole Foods Market", daysAgo: 21 },
    ],
  },
  {
    name: "Marcus Chen",
    email: "marcus.chen@outlook.com",
    accountNumber: "5106729043118820",
    balance: "519.12",
    transactions: [
      { amount: "89.00", merchant: "Spotify", daysAgo: 6 },
      { amount: "1249.99", merchant: "Best Buy", daysAgo: 14 },
      { amount: "54.20", merchant: "Uber", daysAgo: 30 },
    ],
  },
  {
    name: "Sofia Ramirez",
    email: "sofia.ramirez@yahoo.com",
    accountNumber: "4716348812900531",
    balance: "7320.88",
    transactions: [
      { amount: "320.00", merchant: "Delta Air Lines", daysAgo: 9 },
      { amount: "76.49", merchant: "Target", daysAgo: 18 },
      { amount: "210.75", merchant: "Sephora", daysAgo: 25 },
    ],
  },
  {
    name: "James O'Connor",
    email: "james.oconnor@gmail.com",
    accountNumber: "5391772065540019",
    balance: "1183.40",
    transactions: [
      { amount: "45.99", merchant: "Netflix", daysAgo: 3 },
      { amount: "899.00", merchant: "Wayfair", daysAgo: 16 },
      { amount: "132.10", merchant: "Home Depot", daysAgo: 33 },
    ],
  },
  {
    name: "Aisha Patel",
    email: "aisha.patel@protonmail.com",
    accountNumber: "4024007145883362",
    balance: "4602.17",
    transactions: [
      { amount: "1580.00", merchant: "Marriott Hotels", daysAgo: 7 },
      { amount: "62.30", merchant: "Starbucks", daysAgo: 19 },
      { amount: "248.99", merchant: "Lululemon", daysAgo: 27 },
    ],
  },
  {
    name: "Daniel Kim",
    email: "daniel.kim@gmail.com",
    accountNumber: "5234881007763345",
    balance: "298.76",
    transactions: [
      { amount: "199.99", merchant: "Adidas", daysAgo: 5 },
      { amount: "27.50", merchant: "Chipotle", daysAgo: 12 },
      { amount: "415.00", merchant: "Ticketmaster", daysAgo: 22 },
    ],
  },
  {
    name: "Emma Thompson",
    email: "emma.thompson@icloud.com",
    accountNumber: "4485992037751108",
    balance: "5210.00",
    transactions: [
      { amount: "742.40", merchant: "IKEA", daysAgo: 8 },
      { amount: "59.99", merchant: "Audible", daysAgo: 23 },
      { amount: "168.25", merchant: "REI Co-op", daysAgo: 41 },
    ],
  },
  {
    name: "Liam Murphy",
    email: "liam.murphy@hotmail.com",
    accountNumber: "5505123488907742",
    balance: "962.33",
    transactions: [
      { amount: "34.99", merchant: "DoorDash", daysAgo: 2 },
      { amount: "560.00", merchant: "Samsung", daysAgo: 13 },
      { amount: "112.00", merchant: "Costco Wholesale", daysAgo: 38 },
    ],
  },
  {
    name: "Grace Nguyen",
    email: "grace.nguyen@gmail.com",
    accountNumber: "4929775510024486",
    balance: "3458.91",
    transactions: [
      { amount: "1099.00", merchant: "Dyson", daysAgo: 10 },
      { amount: "84.60", merchant: "Trader Joe's", daysAgo: 20 },
      { amount: "299.99", merchant: "Bose", daysAgo: 45 },
    ],
  },
  {
    name: "Noah Williams",
    email: "noah.williams@outlook.com",
    accountNumber: "5172004388190657",
    balance: "1740.05",
    transactions: [
      { amount: "475.00", merchant: "United Airlines", daysAgo: 1 },
      { amount: "22.99", merchant: "Hulu", daysAgo: 17 },
      { amount: "688.50", merchant: "Crate & Barrel", daysAgo: 29 },
    ],
  },
];

// Refund requests reference customers/transactions by index into the arrays
// above. Each entry maps to a real seeded transaction so links are valid.
type RefundSeed = {
  customerIndex: number;
  txnIndex: number;
  amount: string;
  reason: string;
  evidenceUrl: string | null;
  status: "requested" | "pending_approval" | "completed" | "rejected";
  requestedBy: string;
  approvedBy: string | null;
  decidedAt: Date | null;
  createdAt: Date;
};

const refunds: RefundSeed[] = [
  // --- several `requested` below threshold (routine agent processing) ---
  {
    customerIndex: 0,
    txnIndex: 0,
    amount: "129.99",
    reason: "Item arrived damaged; customer requests full refund.",
    evidenceUrl: "https://evidence.example.com/tickets/ref-1001.pdf",
    status: "requested",
    requestedBy: AGENT,
    approvedBy: null,
    decidedAt: null,
    createdAt: daysAgo(3, 10, 15),
  },
  {
    customerIndex: 2,
    txnIndex: 1,
    amount: "76.49",
    reason: "Duplicate charge on the same order.",
    evidenceUrl: null,
    status: "requested",
    requestedBy: AGENT,
    approvedBy: null,
    decidedAt: null,
    createdAt: daysAgo(5, 14, 30),
  },
  {
    customerIndex: 5,
    txnIndex: 1,
    amount: "27.50",
    reason: "Order never delivered per courier tracking.",
    evidenceUrl: "https://evidence.example.com/tickets/ref-1003.png",
    status: "requested",
    requestedBy: AGENT,
    approvedBy: null,
    decidedAt: null,
    createdAt: daysAgo(2, 9, 5),
  },
  {
    customerIndex: 7,
    txnIndex: 0,
    amount: "34.99",
    reason: "Cold food, refund requested via support chat.",
    evidenceUrl: null,
    status: "requested",
    requestedBy: AGENT,
    approvedBy: null,
    decidedAt: null,
    createdAt: daysAgo(1, 18, 45),
  },
  // --- several `requested` above threshold (route to approval) ---
  {
    customerIndex: 1,
    txnIndex: 1,
    amount: "1249.99",
    reason: "Defective laptop, customer wants full refund not exchange.",
    evidenceUrl: "https://evidence.example.com/tickets/ref-1005.pdf",
    status: "requested",
    requestedBy: AGENT,
    approvedBy: null,
    decidedAt: null,
    createdAt: daysAgo(6, 11, 0),
  },
  {
    customerIndex: 8,
    txnIndex: 0,
    amount: "1099.00",
    reason: "Product recalled by manufacturer; refund authorized.",
    evidenceUrl: "https://evidence.example.com/tickets/ref-1006.pdf",
    status: "requested",
    requestedBy: AGENT,
    approvedBy: null,
    decidedAt: null,
    createdAt: daysAgo(4, 16, 20),
  },
  {
    customerIndex: 3,
    txnIndex: 1,
    amount: "899.00",
    reason: "Furniture delivered with wrong specifications.",
    evidenceUrl: null,
    status: "requested",
    requestedBy: AGENT,
    approvedBy: null,
    decidedAt: null,
    createdAt: daysAgo(8, 13, 10),
  },
  // --- high-value `pending_approval` reserved for the role-flip demo ---
  {
    customerIndex: 4,
    txnIndex: 0,
    amount: "1580.00",
    reason: "Hotel double-booked; full stay refund escalated for approval.",
    evidenceUrl: "https://evidence.example.com/tickets/ref-1008.pdf",
    status: "pending_approval",
    requestedBy: AGENT,
    approvedBy: null,
    decidedAt: null,
    createdAt: daysAgo(5, 8, 30),
  },
  {
    customerIndex: 9,
    txnIndex: 2,
    amount: "688.50",
    reason: "Damaged in transit; awaiting manager sign-off.",
    evidenceUrl: null,
    status: "pending_approval",
    requestedBy: AGENT,
    approvedBy: null,
    decidedAt: null,
    createdAt: daysAgo(7, 15, 0),
  },
  // --- one more routine below-threshold for queue volume ---
  {
    customerIndex: 6,
    txnIndex: 1,
    amount: "59.99",
    reason: "Subscription auto-renewed after cancellation.",
    evidenceUrl: "https://evidence.example.com/tickets/ref-1010.png",
    status: "requested",
    requestedBy: AGENT,
    approvedBy: null,
    decidedAt: null,
    createdAt: daysAgo(9, 12, 40),
  },
  // --- one completed (terminal) ---
  {
    customerIndex: 0,
    txnIndex: 1,
    amount: "642.00",
    reason: "Approved return for unopened device.",
    evidenceUrl: "https://evidence.example.com/tickets/ref-1011.pdf",
    status: "completed",
    requestedBy: AGENT,
    approvedBy: MANAGER,
    decidedAt: daysAgo(10, 9, 30),
    createdAt: daysAgo(12, 9, 0),
  },
  // --- one rejected (terminal) ---
  {
    customerIndex: 2,
    txnIndex: 0,
    amount: "320.00",
    reason: "Refund denied: outside the return window.",
    evidenceUrl: null,
    status: "rejected",
    requestedBy: AGENT,
    approvedBy: MANAGER,
    decidedAt: daysAgo(6, 14, 0),
    createdAt: daysAgo(8, 9, 0),
  },
];

async function main() {
  // 1. Delete in FK-safe order so the seed is idempotent.
  await prisma.refundRequest.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.account.deleteMany();
  await prisma.customer.deleteMany();

  // 2. Create customers, one account each, and their transactions.
  // Keep handles to created records so refunds can link to real rows.
  const createdCustomers: { id: string }[] = [];
  const createdTxns: { id: string }[][] = [];

  for (const c of customers) {
    const customer = await prisma.customer.create({
      data: {
        name: c.name,
        email: c.email,
        accountNumber: c.accountNumber,
        createdAt: daysAgo(50),
        accounts: {
          create: {
            balance: c.balance,
            status: "active",
            createdAt: daysAgo(50),
          },
        },
      },
      include: { accounts: true },
    });

    const accountId = customer.accounts[0].id;
    const txns: { id: string }[] = [];
    for (const t of c.transactions) {
      const txn = await prisma.transaction.create({
        data: {
          accountId,
          amount: t.amount,
          merchant: t.merchant,
          createdAt: daysAgo(t.daysAgo),
        },
      });
      txns.push({ id: txn.id });
    }

    createdCustomers.push({ id: customer.id });
    createdTxns.push(txns);
  }

  // 3. Create refund requests linked to real transactions/customers.
  for (const r of refunds) {
    const customerId = createdCustomers[r.customerIndex].id;
    const transactionId = createdTxns[r.customerIndex][r.txnIndex].id;
    await prisma.refundRequest.create({
      data: {
        transactionId,
        customerId,
        amount: r.amount,
        reason: r.reason,
        evidenceUrl: r.evidenceUrl,
        status: r.status,
        requestedBy: r.requestedBy,
        approvedBy: r.approvedBy,
        decidedAt: r.decidedAt,
        createdAt: r.createdAt,
      },
    });
  }

  // 4. One-line summary.
  const [customerCount, accountCount, txnCount, refundCount] = await Promise.all([
    prisma.customer.count(),
    prisma.account.count(),
    prisma.transaction.count(),
    prisma.refundRequest.count(),
  ]);

  const byStatus = await prisma.refundRequest.groupBy({
    by: ["status"],
    _count: { _all: true },
  });
  const statusSummary = byStatus
    .map((s) => `${s.status}=${s._count._all}`)
    .sort()
    .join(", ");

  console.log(
    `Seed complete: ${customerCount} customers, ${accountCount} accounts, ${txnCount} transactions, ${refundCount} refund_requests (${statusSummary}). Threshold=${THRESHOLD}.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
