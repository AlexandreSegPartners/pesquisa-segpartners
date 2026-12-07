declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    PANEL_PASSWORD_SHA256?: string;
    SURVEY_INVITE_SHA256?: string;
    BUCKET?: R2Bucket;
  }
}
