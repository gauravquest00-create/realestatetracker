import dotenv from 'dotenv';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import User from '../models/User.js';
import Project from '../models/Project.js';
import { getOrCreateSettings } from '../services/settingsService.js';
import { createProspect, convertProspectToLead } from '../services/prospectService.js';
import { createFollowUp } from '../services/followUpService.js';
import { createMeeting } from '../services/meetingService.js';
import { createSiteVisit } from '../services/siteVisitService.js';
import { createDeal } from '../services/dealService.js';
import { createProject } from '../services/projectService.js';
import { computeWeeklyPerformance } from '../services/performanceService.js';
import { logger } from '../utils/logger.js';

dotenv.config();

async function seed() {
  await connectDatabase();

  const email = (process.env.SEED_ADMIN_EMAIL || 'gaurav@realestatetracker.in').toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe@123';
  const name = process.env.SEED_ADMIN_NAME || 'Gaurav Kumar';

  let user = await User.findOne({ email });
  if (!user) {
    const passwordHash = await User.hashPassword(password);
    user = await User.create({
      name,
      email,
      passwordHash,
      phone: '+91 98765 00001',
      roleTitle: process.env.SEED_ADMIN_ROLE_TITLE || 'Real Estate Consultant',
      company: 'Real Estate Tracker Advisory',
    });
    logger.info(`Created primary consultant account: ${email}`);
  } else {
    logger.info(`Account already exists: ${email}`);
  }

  await getOrCreateSettings(user._id);

  const existingProjects = await Project.countDocuments({ owner: user._id });
  if (existingProjects === 0) {
    const p1 = await createProject(user._id, {
      name: 'Skymark City',
      developer: 'Skymark Developers',
      location: 'SPR, New Gurugram',
      microMarket: 'Southern Peripheral Road',
      propertyTypes: ['Plot', 'Builder Floor'],
      priceRange: '₹40L – ₹95L',
      sizeRange: '120 – 180 sq yd',
      possessionStatus: 'Ready to Move',
      commissionPercent: 2,
    });
    const p2 = await createProject(user._id, {
      name: 'Riverwood Residences',
      developer: 'Riverwood Infra',
      location: 'Dwarka Expressway',
      microMarket: 'Sector 90–102',
      propertyTypes: ['Plot', '2–3 BHK Apartment'],
      priceRange: '₹35L – ₹85L',
      sizeRange: '100 – 150 sq yd',
      possessionStatus: 'Under Construction',
      commissionPercent: 2,
    });
    const p3 = await createProject(user._id, {
      name: 'Global City Enclave',
      developer: 'Global Infra',
      location: 'Sohna Road',
      microMarket: 'South of Gurugram',
      propertyTypes: ['Plot', 'Villa'],
      priceRange: '₹28L – ₹75L',
      sizeRange: '150 – 250 sq yd',
      possessionStatus: 'Under Construction',
      commissionPercent: 2.5,
    });

    const now = Date.now();
    const day = 86400000;

    const pr1 = await createProspect(user._id, {
      name: 'Rahul Sharma',
      phone: '+91 98765 43210',
      email: 'rahul.sharma@example.com',
      source: 'Website',
      location: 'Delhi, India',
      preferredLocation: 'SPR, New Gurugram',
      propertyType: 'Plot 120–150 yd',
      sizeRequirement: '120–150 sq yd',
      budget: '₹40–50 Lakh',
      budgetValue: 4500000,
      buyingPurpose: 'End Use',
      purchaseTimeline: '1–2 Months',
      temperature: 'Hot',
      status: 'Interested',
      projectRef: p1._id,
      notes: 'Looking for corner plot near SPR.',
      createdAt: new Date(now - 2 * day),
    });

    const pr2 = await createProspect(user._id, {
      name: 'Amit Verma',
      phone: '+91 98123 45678',
      email: 'amit.verma@example.com',
      source: 'Reference',
      location: 'Gurugram',
      preferredLocation: 'Dwarka Expressway',
      propertyType: 'Plot 100–150 yd',
      sizeRequirement: '125 sq yd',
      budget: '₹35–45 Lakh',
      budgetValue: 3800000,
      buyingPurpose: 'Investment',
      purchaseTimeline: 'Immediate',
      temperature: 'Warm',
      status: 'Contacted',
      projectRef: p2._id,
      createdAt: new Date(now - 1 * day),
    });

    const pr3 = await createProspect(user._id, {
      name: 'Neha Gupta',
      phone: '+91 87654 32109',
      source: 'Website',
      location: 'Gurugram',
      preferredLocation: 'Sohna',
      propertyType: 'Plot 200+ yd',
      budget: '₹28–35 Lakh',
      budgetValue: 3000000,
      temperature: 'Cold',
      status: 'New',
      projectRef: p3._id,
    });

    const pr4 = await createProspect(user._id, {
      name: 'Deepak Singh',
      phone: '+91 91234 56789',
      source: 'Ads',
      location: 'New Gurugram',
      preferredLocation: 'SPR, New Gurugram',
      propertyType: 'Apartment 2 BHK',
      budget: '₹40–55 Lakh',
      budgetValue: 4800000,
      temperature: 'Hot',
      status: 'Interested',
      projectRef: p1._id,
    });

    const pr5 = await createProspect(user._id, {
      name: 'Riya Mehta',
      phone: '+91 99887 76655',
      source: 'Walk-in',
      location: 'Sector 67, Gurugram',
      preferredLocation: 'Sector 67',
      propertyType: 'Plot 150–200 yd',
      budget: '₹55–65 Lakh',
      budgetValue: 6000000,
      temperature: 'Warm',
      status: 'Contacted',
    });

    // Convert Rahul & Amit to Leads (preserving permanent P->L history)
    const { lead: l1 } = await convertProspectToLead(user._id, pr1._id, {
      leadType: 'Hot',
      qualificationReason: 'Budget verified, ready for site visit this weekend',
    });
    const { lead: l2 } = await convertProspectToLead(user._id, pr2._id, {
      leadType: 'Warm',
      qualificationReason: 'Referred investor with immediate token readiness',
    });

    await createFollowUp(user._id, {
      entityType: 'Lead',
      entityRef: l1._id,
      followUpType: 'Call',
      scheduledAt: new Date(now + 3 * 3600 * 1000),
      status: 'Pending',
      notes: 'Confirm plot inventory & payment plan for SPR',
    });

    await createFollowUp(user._id, {
      entityType: 'Lead',
      entityRef: l2._id,
      followUpType: 'WhatsApp',
      scheduledAt: new Date(now + 24 * 3600 * 1000),
      status: 'Confirmed',
      notes: 'Share Riverwood brochure & RERA sheet',
    });

    await createMeeting(user._id, {
      title: 'Project Discussion — Skymark City',
      entityType: 'Lead',
      entityRef: l1._id,
      projectRef: p1._id,
      projectName: p1.name,
      meetingType: 'In-Person',
      location: 'DLF SPR Lounge',
      scheduledAt: new Date(now + 6 * 3600 * 1000),
      status: 'Confirmed',
      agenda: 'Review corner plot pricing and payment milestones',
    });

    await createSiteVisit(user._id, {
      entityType: 'Lead',
      entityRef: l1._id,
      projectRef: p1._id,
      projectName: p1.name,
      location: p1.location,
      scheduledAt: new Date(now + 2 * day),
      confirmed: true,
      status: 'Confirmed',
      nextAction: 'Collect booking expression of interest',
    });

    await createDeal(user._id, {
      leadRef: l1._id,
      projectRef: p1._id,
      projectName: p1.name,
      unitDetails: 'Plot B-14 (140 sq yd)',
      dealValue: 4200000,
      commissionAmount: 84000,
      actualRevenueReceived: 84000,
      paymentStatus: 'Received',
      status: 'Won',
      notes: 'Closed smoothly after weekend site visit.',
    });

    await createDeal(user._id, {
      leadRef: l2._id,
      projectRef: p2._id,
      projectName: p2.name,
      unitDetails: 'Plot A-22 (125 sq yd)',
      dealValue: 3650000,
      commissionAmount: 73000,
      actualRevenueReceived: 36500,
      paymentStatus: 'Partial',
      status: 'In Progress',
      notes: 'Token received; registry scheduled next week.',
    });

    await computeWeeklyPerformance(user._id, new Date());
    logger.info('Seeded realistic Real Estate Tracker sample CRM records.');
  }

  await disconnectDatabase();
}

seed().catch((err) => {
  logger.error('Seed failed', { error: err.message });
  process.exit(1);
});
