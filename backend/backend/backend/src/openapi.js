const op = (tag, summary, { auth = true, query = [], body } = {}) => ({
  tags: [tag],
  summary,
  security: auth ? [{ cookie: [] }] : [],
  parameters: query.map((name) => ({ name, in: 'query', schema: { type: 'string' } })),
  ...(body && {
    requestBody: { content: { 'application/json': { example: body } } },
  }),
  responses: { 200: { description: 'Success' } },
});

const paths = {
  '/health': { get: op('System', 'Health check', { auth: false }) },
  '/auth/signup': { post: op('Auth', 'Create account', { auth: false, body: { name: 'Ali', email: 'ali@example.com', password: 'password123' } }) },
  '/auth/login': { post: op('Auth', 'Log in', { auth: false, body: { email: 'ali@example.com', password: 'password123' } }) },
  '/auth/logout': { post: op('Auth', 'Log out', { auth: false }) },
  '/auth/me': { get: op('Auth', 'Current user') },
  '/auth/profile': { put: op('Auth', 'Update name or password', { body: { name: 'New name' } }) },
  '/websites': {
    get: op('Websites', 'List websites'),
    post: op('Websites', 'Add website', { body: { name: 'Example', url: 'https://example.com' } }),
  },
  '/websites/{id}': {
    put: op('Websites', 'Edit website', { body: { name: 'Example' } }),
    delete: op('Websites', 'Delete website'),
  },
  '/audits': {
    get: op('Audits', 'Audit history', { query: ['search', 'severity', 'category', 'from', 'to', 'sort', 'order', 'page', 'limit'] }),
    post: op('Audits', 'Start an audit', { body: { url: 'https://example.com' } }),
  },
  '/audits/compare': { get: op('Audits', 'Compare two audits', { query: ['a', 'b'] }) },
  '/audits/{id}': { get: op('Audits', 'Full report') },
  '/audits/{id}/status': { get: op('Audits', 'Audit progress') },
  '/audits/{id}/chat': { post: op('AI', 'Ask about a report', { body: { message: 'What should I fix first?', history: [] } }) },
  '/reports/{auditId}/pdf': { get: op('Reports', 'Download PDF') },
  '/admin/stats': { get: op('Admin', 'Totals') },
  '/admin/users': { get: op('Admin', 'List users', { query: ['search', 'page', 'limit'] }) },
  '/admin/users/{id}': {
    patch: op('Admin', 'Block or unblock', { body: { isBlocked: true } }),
    delete: op('Admin', 'Delete user'),
  },
  '/admin/jobs': { get: op('Admin', 'Audit jobs', { query: ['state'] }) },
  '/admin/activity': { get: op('Admin', 'Recent activity') },
};

for (const [path, methods] of Object.entries(paths)) {
  for (const [, name] of path.matchAll(/\{(\w+)\}/g)) {
    for (const item of Object.values(methods)) {
      item.parameters.push({ name, in: 'path', required: true, schema: { type: 'integer' } });
    }
  }
}

export default {
  openapi: '3.0.3',
  info: { title: 'SEOLens API', version: '1.0.0', description: 'Log in first; the session cookie is then sent automatically.' },
  servers: [{ url: '/api' }],
  components: { securitySchemes: { cookie: { type: 'apiKey', in: 'cookie', name: 'token' } } },
  paths,
};
