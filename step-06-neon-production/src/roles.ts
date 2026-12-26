// Admin ya owner? Better Auth role kabhi "admin,member" jaisi comma wali string bhi hoti hai.
export function isAdmin(role: string): boolean {
    const roles = role.split(",").map((r) => r.trim());
    return roles.includes("admin") || roles.includes("owner");
  }
  
  // Admin-only tools yahan se guzarte hain. Admin ho to null, warna 403-style error.
  export function requireAdmin(role: string) {
    if (isAdmin(role)) return null;
    return {
      isError: true,
      content: [
        {
          type: "text" as const,
          text: "403 Forbidden: only company admins can list members. Ask an admin of your company.",
        },
      ],
    };
  }