import Joi from 'joi';
import { websiteModel } from '../../models/website.js';
import { assertSafeUrl } from '../../services/ssrf.js';

export const schemas = {
  create: Joi.object({
    name: Joi.string().trim().min(1).max(80).required(),
    url: Joi.string().trim().max(2048).required(),
  }),
  update: Joi.object({
    name: Joi.string().trim().min(1).max(80),
    url: Joi.string().trim().max(2048),
  }).min(1),
  idParam: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
};

export async function list(req, res, next) {
  try {
    const websites = await websiteModel.listByUser(req.user.id);
    res.json({ websites });
  } catch (err) {
    next(err);
  }
}

export async function create(req, res, next) {
  try {
    const url = await assertSafeUrl(req.body.url);
    const website = await websiteModel.create({
      userId: req.user.id,
      name: req.body.name,
      url,
    });
    res.status(201).json({ website });
  } catch (err) {
    next(err);
  }
}

export async function update(req, res, next) {
  try {
    const data = { ...req.body };
    if (data.url) data.url = await assertSafeUrl(data.url);

    const website = await websiteModel.update(req.params.id, req.user.id, data);
    if (!website) return res.status(404).json({ message: 'Website nahi mili' });
    res.json({ website });
  } catch (err) {
    next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const ok = await websiteModel.remove(req.params.id, req.user.id);
    if (!ok) return res.status(404).json({ message: 'Website nahi mili' });
    res.json({ message: 'Website delete ho gayi' });
  } catch (err) {
    next(err);
  }
}