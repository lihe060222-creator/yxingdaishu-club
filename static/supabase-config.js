/**
 * Supabase 前端公开配置（仅存放公开的 Project URL 与 Publishable / anon Key）
 *
 * 重要安全提示：
 * 1. 仅可填入 Supabase Dashboard -> Project Settings -> API 中的：
 *    - Project URL (例如 https://xxxx.supabase.co)
 *    - Publishable key (sb_publishable_...) 或 legacy anon public key
 * 2. 严禁在此处填入 service_role 或 sb_secret_ 密钥！
 * 3. 如在 GitHub 仓库 Settings -> Secrets and variables -> Actions 中配置了
 *    SUPABASE_URL 与 SUPABASE_ANON_KEY，GitHub Actions 部署时会自动注入覆盖此处占位符。
 */
export const SUPABASE_CONFIG = {
  url: 'https://enduqpghrdmjwzivdkhc.supabase.co',
  anonKey: 'sb_publishable_3osG3LKHgb0zsUvrS5EWRQ__P2eIZy9',
  redirectUrl: 'https://lihe060222-creator.github.io/yxingdaishu-club/'
};

export function isSupabaseConfigured() {
  const url = (SUPABASE_CONFIG.url || '').trim();
  const key = (SUPABASE_CONFIG.anonKey || '').trim();
  if (!url || !key) return false;
  if (url.includes('YOUR_SUPABASE') || key.includes('YOUR_SUPABASE')) return false;
  if (!/^https:\/\/.+\.supabase\.co\/?$/i.test(url)) return false;
  // 安全护栏：拒绝在前端误填 secret / service_role 密钥
  if (/^sb_secret_/i.test(key) || /service_role/i.test(key)) return false;
  return true;
}
