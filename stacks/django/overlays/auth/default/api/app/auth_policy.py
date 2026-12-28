REFRESHED = "REFRESHED"
BENIGN_REUSE = "REFRESH_TOKEN_REUSE_BENIGN"
TERMINAL_REUSE = "REFRESH_TOKEN_REUSE_TERMINAL"


def classify_refresh_reuse(revoked_at, replaced_by):
    if revoked_at is None:
        return REFRESHED
    return BENIGN_REUSE if replaced_by else TERMINAL_REUSE
