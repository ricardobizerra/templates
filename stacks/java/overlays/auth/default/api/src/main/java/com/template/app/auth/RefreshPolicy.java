package com.template.app.auth;

public final class RefreshPolicy {
  public static final String REFRESHED = "REFRESHED";
  public static final String BENIGN_REUSE = "REFRESH_TOKEN_REUSE_BENIGN";
  public static final String TERMINAL_REUSE = "REFRESH_TOKEN_REUSE_TERMINAL";

  private RefreshPolicy() {}

  public static String classify(boolean revoked, String replacedBy) {
    if (!revoked) {
      return REFRESHED;
    }
    return replacedBy != null && !replacedBy.isBlank() ? BENIGN_REUSE : TERMINAL_REUSE;
  }
}
