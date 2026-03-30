import { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { db } from "@/lib/sheets/client";
import type { SystemRole } from "@/types";

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],

  callbacks: {
    async signIn({ user }) {
      if (!user.email) return "/login?error=OAuthSignin";

      try {
        const dbUser = await db.users.findByEmail(user.email);
        if (!dbUser) return "/login?error=NotRegistered";

        const isActive =
          dbUser.is_active === undefined ||
          dbUser.is_active === "" ||
          dbUser.is_active?.toString().toUpperCase() === "TRUE";

        if (!isActive) return "/login?error=Disabled";

        // ✅ Tự động cập nhật full_name từ Google nếu Sheet để trống
        // hoặc nếu muốn luôn đồng bộ tên Google → đổi điều kiện thành: dbUser.full_name !== user.name
        if (!dbUser.full_name && user.name && dbUser.id) {
          await db.users.update(dbUser.id, {
            full_name: user.name,
          });
        }

        return true;
      } catch (err) {
        console.error("[AUTH] signIn error:", err);
        return "/login?error=SheetError";
      }
    },

    async jwt({ token, user, account }) {
      if (account && user?.email) {
        try {
          const dbUser = await db.users.findByEmail(user.email);
          if (dbUser) {
            token.id = dbUser.id || user.email;
            token.system_role = (dbUser.system_role as SystemRole) || "STUDENT";
            token.student_code = dbUser.student_code || undefined;
            token.department = dbUser.department || undefined;
            // ✅ Ưu tiên tên từ Google (user.name) nếu Sheet để trống
            token.full_name = dbUser.full_name || user.name || "";
          }
        } catch (err) {
          console.error("[AUTH] jwt error:", err);
        }
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string) || session.user.email!;
        session.user.system_role =
          (token.system_role as SystemRole) || "STUDENT";
        session.user.student_code = token.student_code as string | undefined;
        session.user.department = token.department as string | undefined;
        session.user.name = (token.full_name as string) || session.user.name;
      }
      return session;
    },
  },

  pages: {
    signIn: "/login",
    error: "/login",
  },

  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60,
  },

  secret: process.env.NEXTAUTH_SECRET,
};

// ─── Extend NextAuth types ────────────────────────────────────
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      image?: string;
      system_role: SystemRole;
      student_code?: string;
      department?: string;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    system_role: SystemRole;
    student_code?: string;
    department?: string;
    full_name?: string;
  }
}
