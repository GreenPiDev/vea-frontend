// Single source of truth for backend REST paths — mirrors vea-api's
// controllers 1:1. Never inline a path string elsewhere; add it here so a
// route rename is a one-line change instead of a grep-and-hope.
export const Paths = {
  AuthRequestCode: '/auth/request-code',
  AuthVerifyCode: '/auth/verify-code',
  AuthMe: '/auth/me',
  AuthLogin: '/auth/login',
  AuthRegister: '/auth/register',
  AuthRegisterVerify: '/auth/register/verify',
  AuthForgotPassword: '/auth/forgot-password',
  AuthResetPassword: '/auth/reset-password',
  AuthChangePassword: '/auth/change-password',
  AuthLogout: '/auth/logout',
  AuthLogoutOthers: '/auth/logout-others',

  AccountProfile: '/account/profile',
  AccountAddresses: '/account/addresses',

  ArtistProfiles: '/artist-profiles',
  ArtistProfileMe: '/artist-profiles/me',

  Artworks: '/artworks',
  ArtworksCatalog: '/artworks/catalog',
  ArtworksMine: '/artworks/mine',

  Exhibitions: '/exhibitions',
  ExhibitionsMine: '/exhibitions/mine',
  ExhibitionsAdmin: '/exhibitions/admin',

  ExhibitionTemplates: '/exhibition-templates',
  ExhibitionTemplatesMine: '/exhibition-templates/mine',

  FurnitureAssets: '/furniture-assets',
  FurnitureAssetsMine: '/furniture-assets/mine',
  FurnitureAssetsByOrganization: '/furniture-assets/by-organization',

  Organizations: '/organizations',

  Users: '/users',
  Customers: '/users/customers',

  Notifications: '/notifications',

  Orders: '/orders',
  Questions: '/questions',
  BankAccountsMine: '/bank-accounts/mine',
  Revenue: '/revenue',

  OffersMineBuying: '/offers/mine/buying',
  OffersMineSelling: '/offers/mine/selling',

  ArtworkRemovalRequests: '/artwork-removal-requests',

  FavoritesMine: '/favorites/mine',
  FavoritesMineIds: '/favorites/mine/ids',
} as const;
