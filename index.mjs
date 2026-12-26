import { createNewWebApp } from './app.mjs';

const app = createNewWebApp();

export const handler = async event => {
  if (!event?.requestContext?.http || !event?.requestContext?.authorizer?.iam) {
    return {
      statusCode: 403,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ error: 'aws-iam-required' }),
    };
  }
  const method = event.requestContext.http.method || 'GET';
  const rawPath = event.rawPath || '/';
  const bodyText = event.isBase64Encoded
    ? Buffer.from(event.body || '', 'base64').toString('utf8')
    : (event.body || '');
  const reply = app.handleRequest(method, rawPath, bodyText);
  return { statusCode: reply.status, headers: reply.headers, body: reply.body };
};
