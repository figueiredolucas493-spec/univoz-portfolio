import { z } from 'zod';
import { database } from '../server/db';
import { hashPassword } from '../server/auth';

const config = z.object({
  UNI_BOOTSTRAP_SLUG: z.string().regex(/^[a-z0-9-]{2,60}$/),
  UNI_BOOTSTRAP_UNIVERSITY: z.string().min(3).max(120),
  UNI_BOOTSTRAP_CAMPUS: z.string().min(3).max(120),
  UNI_BOOTSTRAP_NAME: z.string().min(3).max(120),
  UNI_BOOTSTRAP_EMAIL: z.email().toLowerCase(),
  UNI_BOOTSTRAP_PASSWORD: z.string().min(16).max(128),
}).safeParse(process.env);
if (!config.success) throw new Error('Confira as variáveis UNI_BOOTSTRAP_* no guia de implantação.');
const c = config.data;
const sql = database();
try {
  const password = await hashPassword(c.UNI_BOOTSTRAP_PASSWORD);
  await sql.begin(async (tx) => {
    const [university] = await tx`INSERT INTO university (slug,name) VALUES (${c.UNI_BOOTSTRAP_SLUG},${c.UNI_BOOTSTRAP_UNIVERSITY}) RETURNING id`;
    await tx`INSERT INTO campus (university_id,name) VALUES (${university.id},${c.UNI_BOOTSTRAP_CAMPUS})`;
    await tx`INSERT INTO account (university_id,name,email,role,password_hash)
      VALUES (${university.id},${c.UNI_BOOTSTRAP_NAME},${c.UNI_BOOTSTRAP_EMAIL},'central_admin',${password})`;
  });
  console.log('Instituição e administrador inicial cadastrados.');
} finally { await sql.end(); }
