import { primaryEmail } from "@/lib/mail";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { neon } from "@neondatabase/serverless";
import { z } from "zod";

declare module "next-auth" {
  interface Session {
    primaryAdmin?: boolean;
  }
}

const credentialsSchema = z.object({
  shop: z
    .string()
    .regex(/^[a-z0-9-]{1,180}$/)
    .optional(),
  identifier: z.string().trim().min(1).optional(),
  password: z.string().min(1).optional(),
  phone: z.string().trim().optional(),
  code: z.string().trim().optional(),
});

function sqlClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL chưa được cấu hình.");
  return neon(url);
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Google,
    Credentials({
      id: "primary-admin",
      name: "Xác minh quản trị",
      credentials: { code: {} },
      async authorize(raw) {
        if (typeof raw.code !== "string" || !/^\d{8}$/.test(raw.code))
          return null;
        const sql = sqlClient();
        const [row] =
          await sql`UPDATE admin_challenges c SET attempts=attempts+1 FROM users u
          WHERE c.user_id=u.id AND u.email=${primaryEmail} AND u.status='active'
          AND c.issued_at>now()-interval '10 minutes' AND c.attempts<5
          RETURNING u.id,u.full_name,c.code_hash`;
        if (!row || !(await bcrypt.compare(raw.code, row.code_hash)))
          return null;
        const [used] =
          await sql`DELETE FROM admin_challenges WHERE user_id=${row.id} AND code_hash=${row.code_hash} RETURNING user_id`;
        return used
          ? {
              id: String(row.id),
              email: primaryEmail,
              name: row.full_name || "Quản trị viên",
            }
          : null;
      },
    }),
    Credentials({
      id: "password",
      name: "Tài khoản",
      credentials: {
        shop: {},
        identifier: {},
        password: {},
      },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success || !parsed.data.identifier || !parsed.data.password)
          return null;

        const sql = sqlClient();
        const identifier = parsed.data.identifier;
        const [user] = parsed.data.shop
          ? await sql`
          SELECT u.id, u.customer_login AS username,u.customer_email AS email,u.password_hash,u.full_name,u.status
          FROM users u JOIN shops s ON s.id=u.customer_shop_id
          WHERE s.slug=${parsed.data.shop} AND s.status='approved'
          AND (u.customer_login=${identifier} OR u.customer_email=${identifier})
        `
          : await sql`
          SELECT id, username, email, phone, password_hash, full_name, status
          FROM users
          WHERE customer_shop_id IS NULL AND (username = ${identifier} OR email = ${identifier})
          LIMIT 1
        `;
        if (!user?.password_hash || user.status !== "active") return null;
        if (!(await bcrypt.compare(parsed.data.password, user.password_hash)))
          return null;

        return {
          id: String(user.id),
          name: user.full_name ?? user.username ?? user.email ?? "Người dùng",
          email: user.email ?? undefined,
        };
      },
    }),
    Credentials({
      id: "otp",
      name: "OTP",
      credentials: {
        phone: {},
        code: {},
      },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success || !parsed.data.phone || !parsed.data.code)
          return null;

        const sql = sqlClient();
        const [otp] = await sql`
          SELECT id, code_hash, attempts, expires_at, consumed_at
          FROM otp_codes
          WHERE phone = ${parsed.data.phone}
          ORDER BY created_at DESC
          LIMIT 1
        `;
        if (
          !otp ||
          otp.consumed_at ||
          otp.attempts >= 5 ||
          new Date(otp.expires_at).getTime() <= Date.now() ||
          !(await bcrypt.compare(parsed.data.code, otp.code_hash))
        ) {
          if (otp && !otp.consumed_at) {
            await sql`UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ${otp.id}`;
          }
          return null;
        }

        await sql`UPDATE otp_codes SET consumed_at = now() WHERE id = ${otp.id}`;
        await sql`
          INSERT INTO users (phone, phone_verified_at)
          VALUES (${parsed.data.phone}, now())
          ON CONFLICT (phone) DO UPDATE SET phone_verified_at = now(), updated_at = now()
        `;
        const [user] =
          await sql`SELECT id, full_name FROM users WHERE phone = ${parsed.data.phone} LIMIT 1`;
        if (!user) return null;
        return {
          id: String(user.id),
          name: user.full_name ?? "Người dùng",
          email: undefined,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google" || !profile?.sub) return true;
      const sql = sqlClient();
      const email = typeof profile.email === "string" ? profile.email : null;
      const name = typeof profile.name === "string" ? profile.name : null;
      const [user] = await sql`
        INSERT INTO users (email, full_name, email_verified_at)
        VALUES (${email}, ${name}, now())
        ON CONFLICT (email) DO UPDATE SET
          full_name = COALESCE(EXCLUDED.full_name, users.full_name),
          email_verified_at = COALESCE(users.email_verified_at, now()),
          updated_at = now()
        RETURNING id
      `;
      if (!user) return false;
      await sql`
        INSERT INTO user_identities (user_id, provider, provider_user_id)
        VALUES (${user.id}, 'google', ${String(profile.sub)})
        ON CONFLICT (provider, provider_user_id) DO NOTHING
      `;
      return true;
    },
    async jwt({ token, user, account }) {
      if (user) {
        token.adminUntil =
          account?.provider === "primary-admin" ? Date.now() + 8 * 3600000 : 0;
        if (user.id) token.userId = user.id;
        if (account?.provider === "google" && user.email) {
          const sql = sqlClient();
          const [dbUser] =
            await sql`SELECT id FROM users WHERE email = ${user.email} LIMIT 1`;
          if (dbUser) token.userId = String(dbUser.id);
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) session.user.id = String(token.userId ?? "");
      session.primaryAdmin =
        Number(token.adminUntil) > Date.now() &&
        session.user?.email?.toLowerCase() === primaryEmail;
      return session;
    },
  },
  session: { strategy: "jwt" },
});
