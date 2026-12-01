import { cookies } from "next/headers";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AdminThemeProvider } from "@/components/admin/AdminThemeProvider";
import {
  ADMIN_THEME_STORAGE_KEYS,
  buildAdminThemeInitScript,
  parseAdminAccentPreset,
  parseAdminDarkSurface,
  parseAdminThemeMode,
  type AdminThemePreferences,
} from "@/components/admin/adminTheme";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const cookieStore = await cookies();
  const initialPrefs: AdminThemePreferences = {
    mode: parseAdminThemeMode(
      cookieStore.get(ADMIN_THEME_STORAGE_KEYS.mode)?.value
    ),
    surface: parseAdminDarkSurface(
      cookieStore.get(ADMIN_THEME_STORAGE_KEYS.surface)?.value
    ),
    accent: parseAdminAccentPreset(
      cookieStore.get(ADMIN_THEME_STORAGE_KEYS.accent)?.value
    ),
  };

  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html: buildAdminThemeInitScript(initialPrefs),
        }}
      />
      <AdminThemeProvider initialPrefs={initialPrefs}>
        <AdminDashboard />
      </AdminThemeProvider>
    </>
  );
}
