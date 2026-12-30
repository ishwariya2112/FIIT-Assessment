import { Router } from 'express';
import { z } from 'zod';
import { PolicyVersion } from '../../models/PolicyVersion.js';
import { PolicyAcceptance } from '../../models/PolicyAcceptance.js';
import { asyncHandler, AppError } from '../../utils/errors.js';
import { recordAudit } from '../../utils/audit.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';

const router = Router();

router.get(
  '/active',
  requireAuth,
  asyncHandler(async (req, res) => {
    const policy = await PolicyVersion.findOne({ active: true }).sort({ publishedAt: -1 }).lean();
    if (!policy) {
      return res.json({ policy: null, accepted: true });
    }
    const acceptance = await PolicyAcceptance.findOne({
      userId: req.user._id,
      policyVersionId: policy._id,
    }).lean();

    res.json({
      policy: {
        id: policy._id,
        version: policy.version,
        title: policy.title,
        content: policy.content,
        publishedAt: policy.publishedAt,
      },
      accepted: Boolean(acceptance),
      acceptedAt: acceptance?.acceptedAt || null,
    });
  })
);

const acceptSchema = z.object({
  policyVersionId: z.string().min(1, 'Policy version ID is required'),
  accepted: z.literal(true, { errorMap: () => ({ message: 'You must agree to the terms and code of conduct' }) }),
});

router.post(
  '/accept',
  requireAuth,
  validate(acceptSchema),
  asyncHandler(async (req, res) => {
    const { policyVersionId } = req.validated;
    const policy = await PolicyVersion.findById(policyVersionId).lean();
    if (!policy || !policy.active) {
      throw new AppError(404, 'Active policy version not found', 'POLICY_NOT_FOUND');
    }

    const acceptance = await PolicyAcceptance.findOneAndUpdate(
      { userId: req.user._id, policyVersionId: policy._id },
      {
        $setOnInsert: {
          userId: req.user._id,
          policyVersionId: policy._id,
          version: policy.version,
          acceptedAt: new Date(),
          metadata: {
            ip: req.ip || req.headers['x-forwarded-for'] || '',
            userAgent: req.headers['user-agent'] || '',
          },
        },
      },
      { upsert: true, new: true }
    );

    await recordAudit({
      actorId: req.user._id,
      action: 'POLICY_ACCEPTED',
      targetType: 'PolicyVersion',
      targetId: policy._id,
      after: { version: policy.version },
      req,
    });

    res.json({
      message: 'Terms and code of conduct accepted',
      acceptance: {
        version: acceptance.version,
        acceptedAt: acceptance.acceptedAt,
      },
    });
  })
);

export default router;
