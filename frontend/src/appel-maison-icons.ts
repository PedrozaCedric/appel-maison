// Registers the "appel_maison" icon set with the Home Assistant frontend, so
// "appel_maison:logo" can be used wherever an icon is accepted (the panel's
// sidebar entry in particular). Loaded at frontend startup as an extra module.
//
// The logo is the app icon: a house with a handset, one path on a 24x24 grid.

interface CustomIcon {
  path: string;
}

interface CustomIconHelpers {
  getIcon: (name: string) => Promise<CustomIcon>;
  getIconList: () => Promise<{ name: string }[]>;
}

const ICONS: Record<string, string> = {
  logo:
    "M12 2.1L1.5 11.2H4.5V21H19.5V11.2H22.5ZM9.6 10.2C9.9 10.2 10.1 10.4 10.1 10.7C10.1 11.3 10.2 11.9 10.4 12.5" +
    "C10.5 12.7 10.4 12.9 10.3 13.1L9.4 13.9C10 15.1 11 16.1 12.2 16.7L13 15.8C13.2 15.7 13.4 15.6 13.6 15.7" +
    "C14.2 15.9 14.8 16 15.4 16C15.7 16 15.9 16.2 15.9 16.5V17.9C15.9 18.2 15.7 18.4 15.4 18.4" +
    "C10.9 18.4 7.7 15.2 7.7 10.7C7.7 10.4 7.9 10.2 8.2 10.2Z",
};

const iconsWindow = window as unknown as {
  customIcons?: Record<string, CustomIconHelpers>;
};

iconsWindow.customIcons ??= {};
iconsWindow.customIcons.appel_maison = {
  getIcon: async (name) => ({ path: ICONS[name] ?? "" }),
  getIconList: async () => Object.keys(ICONS).map((name) => ({ name })),
};
