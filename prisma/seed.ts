// Seeds a demo organization with sample issues so the app can be shown off immediately.
// Run with: npm run db:seed
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";

const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const DAYS = 24 * 60 * 60 * 1000;

async function main() {
  const org = await prisma.organization.upsert({
    where: { slug: "demo" },
    update: {},
    create: { name: "Demo City", slug: "demo", plan: "PRO" },
  });

  const admin = await prisma.user.upsert({
    where: { email: "demo-admin@smartcity.local" },
    update: { organizationId: org.id, role: "ADMIN" },
    create: {
      email: "demo-admin@smartcity.local",
      name: "Dana Admin",
      role: "ADMIN",
      organizationId: org.id,
    },
  });

  const worker = await prisma.user.upsert({
    where: { email: "demo-worker@smartcity.local" },
    update: { organizationId: org.id, role: "WORKER" },
    create: {
      email: "demo-worker@smartcity.local",
      name: "Wes Worker",
      role: "WORKER",
      organizationId: org.id,
    },
  });

  const citizen = await prisma.user.upsert({
    where: { email: "demo-citizen@smartcity.local" },
    update: { organizationId: org.id, role: "CITIZEN" },
    create: {
      email: "demo-citizen@smartcity.local",
      name: "Casey Citizen",
      role: "CITIZEN",
      organizationId: org.id,
    },
  });

  const base = { lat: 40.7128, lng: -74.006 };
  const sample: Array<{
    title: string;
    description: string;
    category: "POTHOLE" | "STREETLIGHT" | "GRAFFITI" | "GARBAGE" | "FLOODING" | "TRAFFIC_SIGNAL" | "SIDEWALK" | "PARK" | "NOISE" | "OTHER";
    status: "SUBMITTED" | "IN_REVIEW" | "ASSIGNED" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
    priority: number;
    daysAgo: number;
    assigned?: boolean;
  }> = [
    { title: "Deep pothole on 5th Ave", description: "Large pothole causing cars to swerve near the intersection.", category: "POTHOLE", status: "RESOLVED", priority: 3, daysAgo: 45 },
    { title: "Streetlight out on Elm St", description: "Streetlight has been dark for a week, making the corner unsafe at night.", category: "STREETLIGHT", status: "IN_PROGRESS", priority: 2, daysAgo: 20, assigned: true },
    { title: "Graffiti on community center wall", description: "Large graffiti tag appeared overnight on the north wall.", category: "GRAFFITI", status: "RESOLVED", priority: 1, daysAgo: 38 },
    { title: "Overflowing garbage bin at the park", description: "Bin has not been emptied in over a week and is attracting pests.", category: "GARBAGE", status: "SUBMITTED", priority: 2, daysAgo: 3 },
    { title: "Flooding near underpass", description: "Standing water after rain makes the underpass impassable for pedestrians.", category: "FLOODING", status: "IN_REVIEW", priority: 3, daysAgo: 6 },
    { title: "Traffic signal stuck on red", description: "The signal at Main & 3rd has been stuck red in one direction for two days.", category: "TRAFFIC_SIGNAL", status: "ASSIGNED", priority: 3, daysAgo: 10, assigned: true },
    { title: "Cracked sidewalk tripping hazard", description: "Raised, cracked sidewalk slab outside the library.", category: "SIDEWALK", status: "RESOLVED", priority: 1, daysAgo: 50 },
    { title: "Broken swing at Oak Park", description: "One swing's chain has snapped and is unsafe for children.", category: "PARK", status: "IN_PROGRESS", priority: 2, daysAgo: 15, assigned: true },
    { title: "Construction noise after hours", description: "Repeated construction noise well past the permitted hours on weekdays.", category: "NOISE", status: "SUBMITTED", priority: 1, daysAgo: 1 },
    { title: "Fallen tree blocking bike lane", description: "A tree came down in last night's storm and is blocking the bike lane.", category: "OTHER", status: "IN_REVIEW", priority: 3, daysAgo: 2 },
    { title: "Pothole cluster on Birch Rd", description: "Several small potholes forming near the school crossing.", category: "POTHOLE", status: "SUBMITTED", priority: 2, daysAgo: 0 },
    { title: "Dim streetlights in the parking garage", description: "Several lights flickering in the lower level of the garage.", category: "STREETLIGHT", status: "SUBMITTED", priority: 1, daysAgo: 4 },
  ];

  for (const [i, s] of sample.entries()) {
    const createdAt = new Date(Date.now() - s.daysAgo * DAYS);
    await prisma.issue.create({
      data: {
        title: s.title,
        description: s.description,
        category: s.category,
        status: s.status,
        priority: s.priority,
        lat: base.lat + (Math.random() - 0.5) * 0.05,
        lng: base.lng + (Math.random() - 0.5) * 0.05,
        address: "Demo City",
        aiSummary: s.description,
        reportedById: i % 2 === 0 ? citizen.id : admin.id,
        assignedToId: s.assigned ? worker.id : null,
        organizationId: org.id,
        createdAt,
        updatedAt: createdAt,
        resolvedAt: s.status === "RESOLVED" ? createdAt : null,
      },
    });
  }

  console.log(`Seeded "${org.name}" (/city/${org.slug}) with ${sample.length} issues.`);
  console.log(`Invite code to join as a citizen: ${org.inviteCode}`);
}

main().finally(() => prisma.$disconnect());
