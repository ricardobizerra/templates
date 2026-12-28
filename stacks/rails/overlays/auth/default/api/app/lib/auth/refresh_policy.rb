module Auth
  class RefreshPolicy
    REFRESHED = "REFRESHED"
    BENIGN_REUSE = "REFRESH_TOKEN_REUSE_BENIGN"
    TERMINAL_REUSE = "REFRESH_TOKEN_REUSE_TERMINAL"

    def self.classify(revoked_at:, replaced_by:)
      return REFRESHED if revoked_at.nil?

      replaced_by.present? ? BENIGN_REUSE : TERMINAL_REUSE
    end
  end
end
