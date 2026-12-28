export const filterSidebarByRole = function (
  sidebarItems = [],
  userPermissions = []
) {
  let allowedSidebarItems = [];
  let itemsUnderLabel = [];

  for (let i = 0; i < sidebarItems.length; i++) {
    const item = sidebarItems[i];

    if (item.type === 'label') {
      // If there's a previous label with items, push them to the allowed items
      if (itemsUnderLabel.length > 0) {
        allowedSidebarItems.push(...itemsUnderLabel);
        itemsUnderLabel = [];
      }
      itemsUnderLabel.push(item);
    } else if (!item.permission || userPermissions.includes(item.permission)) {
      itemsUnderLabel.push(item);
    }

    // If it's the last item, check if there are any items under the label
    if (i === sidebarItems.length - 1 && itemsUnderLabel.length > 1) {
      allowedSidebarItems.push(...itemsUnderLabel);
    }
  }

  return allowedSidebarItems;
};

export const filterMenuItems = (menuItems = [], permissions = []) => {
  return menuItems
    .filter((item) => {
      if (!item.permission) return true;

      return !permissions.includes(item.permission);
    })
    .map((item) => {
      if (item.children) {
        return {
          ...item,
          children: filterMenuItems(item.children, permissions)
        };
      }

      return item;
    });
};

// userPermissions adalah daftar LARANGAN. "modul:all" melarang seluruh modul.
export const isForbidden = (permission, userPermissions = []) =>
  userPermissions.includes(permission) ||
  userPermissions.includes(`${permission.split(':')[0]}:all`);

// Membungkus setiap halaman dengan izin miliknya dan milik induknya
export const guardRoutes = (routes, guard, inherited = []) =>
  routes.map((route) => {
    const permissions = route.permission
      ? [...inherited, route.permission]
      : inherited;

    return {
      ...route,
      ...(route.element &&
        permissions.length && {
          element: guard(permissions, route.element)
        }),
      ...(route.children && {
        children: guardRoutes(route.children, guard, permissions)
      })
    };
  });

export const filterActionButtons = (permission, listPermissions = []) => {
  const isHavePermissions = !listPermissions.includes(permission);

  // console.log('permission', permission);
  // console.log('is allow', isHavePermissions);

  return isHavePermissions;
};
