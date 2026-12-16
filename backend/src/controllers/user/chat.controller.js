import Joi from 'joi';
import { auditModel } from '../../models/audit.js';
import { askReport, isAiEnabled } from '../../services/ai.js';

export const schemas = {
  chat: Joi.object({
    message: Joi.string().trim().min(1).max(500).required(),
    history: Joi.array()
      .items(
        Joi.object({
          role: Joi.string().valid('user', 'assistant').required(),
          content: Joi.string().max(4000).required(),
        })
      )
      .max(6)
      .default([]),
  }),
};

export async function chat(req, res, next) {
  try {
    const audit = await auditModel.findForUser(req.params.id, req.user.id);
    if (!audit) return res.status(404).json({ message: 'Audit not found' });
    if (audit.status !== 'COMPLETED') {
      return res.status(409).json({ message: 'This audit is not complete yet' });
    }
    if (!isAiEnabled()) {
      return res.status(503).json({ message: 'AI chat is not set up on the server' });
    }

    let reply;
    try {
      reply = await askReport({ audit, ...req.body });
    } catch (err) {
      console.error('Chat AI error:', err.response?.status || '', err.message, JSON.stringify(err.response?.data), JSON.stringify(err.response?.data), JSON.stringify(err.response?.data));
      return res.status(502).json({ message: 'The AI service did not respond. Please try again.' });
    }
    res.json({ reply });
  } catch (err) {
    next(err);
  }
}



