import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";

const debug = true;

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      authorization: { params: { prompt: "consent", access_type: "offline", response_type: "code" } },
    }),
  ],

  secret: process.env.NEXTAUTH_SECRET,

  // Ensure cookies are explicit so local dev (http://localhost) receives them
  // and SSR `getServerSession` can read them. In production, use secure cookie names.
  useSecureCookies: process.env.NODE_ENV === 'production',
  cookies: {
    sessionToken: {
      // Use __Secure- prefix in production (requires secure cookie), otherwise use a plain name for localhost
      name: process.env.NODE_ENV === 'production' ? '__Secure-next-auth.session-token' : 'next-auth.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  },

  session: {
    strategy: "jwt",
  },

  callbacks: {
    async jwt({ token, user, account }) {
      if (debug && account) console.log("NEXTAUTH jwt (account):", { token, account });
      if (account) {
        token.accessToken = account.access_token;
      }
      if (user?.id) {
        token.id = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (debug) console.log("NEXTAUTH session:", { session, token });
      if (token?.id) session.user = session.user || {}, session.user.id = token.id;
      if (token?.accessToken) session.accessToken = token.accessToken;
      return session;
    },
    async redirect({ url, baseUrl }) {
      // After sign in, redirect to dashboard
      if (url.startsWith(baseUrl)) return url;
      if (url.startsWith('/')) return `${baseUrl}${url}`;
      return baseUrl + '/dashboard';
    },
  },

  pages: {
    signIn: '/login',
  },

  debug: true,
};

export default NextAuth(authOptions);
