import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

export interface AuthUser {
  id: string;
  role: "customer" | "admin";
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthUser;
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = req.header("authorization")?.replace(/^Bearer /, "");
  if (!token) {
    res.status(401).json({ error: "unauthenticated", message: "Sign in first" });
    return;
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET as string) as AuthUser;
    next();
  } catch {
    res.status(401).json({ error: "unauthenticated", message: "Invalid token" });
  }
}
