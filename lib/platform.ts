// The Worker runs at the origin root. Only the static build defines this constant.
declare const __GPA_PAGES_BASE__: string
export const staticPages = typeof __GPA_PAGES_BASE__ === "string"
export const baseURL = staticPages ? __GPA_PAGES_BASE__ : "/"
export const storageKey = (key: string) => (staticPages ? "gpa:" + baseURL + ":" + key : key)
