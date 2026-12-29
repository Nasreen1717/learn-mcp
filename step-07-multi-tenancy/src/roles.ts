// Admin ya owner? Better Auth role kabhi "admin,member" jaisi comma wali string bhi hoti hai.
export function isAdmin(role: string): boolean {
    const roles = role.split(",").map((r) => r.trim());
    return roles.includes("admin") || roles.includes("owner");
  }
  
  // Admin-only tools yahan se guzarte hain. Admin ho to null, warna 403-style error.
  // "action" se error message us tool ke mutabiq hota hai, jaise "list members".
  export function requireAdmin(role: string, action = "manage this company") {
    if (isAdmin(role)) return null;
    return {
      isError: true,
      content: [
        {
          type: "text" as const,
          text: `403 Forbidden: only company admins can ${action}. Ask an admin of your company.`,
        },
      ],
    };
  }