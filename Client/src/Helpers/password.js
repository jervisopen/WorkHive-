// The same password rules as the server (Server/lib/password.js).
const COMMON = ['password', 'passw0rd', 'qwerty', 'qwertyuiop', 'asdfgh', 'welcome', 'admin', 'letmein', 'iloveyou', 'workhive', 'freelancer', 'abcdef', 'abcdefgh', 'monkey', 'dragon', 'sunshine', 'princess', 'football', 'india', 'changeme'];
const bytes = (p) => new TextEncoder().encode(p).length;
export const PASSWORD_RULES = [
  { id: "length", label: "8 to 64 characters", test: (p) => p.length >= 8 && p.length <= 64 && bytes(p) <= 72 },
  { id: "upper", label: "An upper-case letter", test: (p) => /[A-Z]/.test(p) },
  { id: "lower", label: "A lower-case letter", test: (p) => /[a-z]/.test(p) },
  { id: "number", label: "A number", test: (p) => /[0-9]/.test(p) },
  { id: "symbol", label: "A symbol (! @ # ? or similar)", test: (p) => /[^A-Za-z0-9\s]/.test(p) },
  { id: "common", label: "Not a common password", test: (p) => !COMMON.includes(p.toLowerCase().replace(/[^a-z]/g, "")) },
];
export const passwordOk = (p) => PASSWORD_RULES.every((r) => r.test(String(p || "")));
