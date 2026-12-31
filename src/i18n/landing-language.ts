export function landingLanguage(pathname: string) {
  if (pathname === "/") {
    return "en";
  }
  if (pathname === "/id/" || pathname === "/id") {
    return "id";
  }
  return null;
}

export function landingPath(language: string) {
  return language === "id" ? "/id/" : "/";
}
