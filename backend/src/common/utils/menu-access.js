export const MENU_ACCESS_BY_ROLE = Object.freeze({
  owner: [],
  collector: ["rent-collector", "catalogue"],
  customer: ["catalogue"],
});

export function getMenuAccess(user) {
  const allowedMenus = MENU_ACCESS_BY_ROLE[user.role] || [];
  if (!Array.isArray(user.menuAccess)) return allowedMenus;
  return user.menuAccess.filter((menu) => allowedMenus.includes(menu));
}
