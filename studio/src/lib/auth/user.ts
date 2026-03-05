import { convexQuery } from "@/lib/convex";
import { getAuthTokenFromRequest } from "@/lib/auth/session";

export type AuthenticatedUser = {
  userId: string;
  email: string;
  sessionToken: string;
};

export const getAuthenticatedUser = async (request: Request): Promise<AuthenticatedUser | null> => {
  const token = getAuthTokenFromRequest(request);
  if (!token) return null;

  const result = (await convexQuery("users:getBySessionToken", {
    token,
  })) as
    | {
        user: { _id: string; email: string };
      }
    | null;

  if (!result?.user?._id || !result.user.email) return null;

  return {
    userId: result.user._id,
    email: result.user.email,
    sessionToken: token,
  };
};
