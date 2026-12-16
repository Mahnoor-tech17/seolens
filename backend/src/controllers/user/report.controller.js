import { auditModel } from '../../models/audit.js';
import { createReportPdf } from '../../services/pdf.js';

export async function pdf(req, res, next) {
  try {
    const audit = await auditModel.findForUser(req.params.auditId, req.user.id);
    if (!audit) return res.status(404).json({ message: 'Audit not found' });
    if (audit.status !== 'COMPLETED') {
      return res.status(409).json({ message: 'This audit is not complete yet' });
    }
    const file = await createReportPdf(audit);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="seolens-report-${audit.id}.pdf"`,
    });
    res.send(file);
  } catch (err) {
    next(err);
  }
}
