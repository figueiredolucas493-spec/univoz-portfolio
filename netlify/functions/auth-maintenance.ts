import { expireAuthRecords, sendRecoveries } from '../../server/auth';

export const config = { schedule: '* * * * *' };

export default async () => {
  await expireAuthRecords();
  await sendRecoveries();
  return new Response(null,{status:204});
};
