import { handle } from '../../server/api';
import { json } from '../../server/http';

export default (request: Request, context: { ip?: string }) => {
  if (!process.env.APP_ORIGIN?.startsWith('https://')) return json({ error:'Configure o domínio HTTPS do UniVoz.' },503);
  return handle(request,context.ip);
};
