export const isStorageAvailable = () => {
  try {
    localStorage.setItem("stockrilo-demo-reset-1", "1");

    return true;
  } catch {
    return false;
  }
};
