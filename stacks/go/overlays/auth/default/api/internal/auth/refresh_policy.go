package auth

const (
	OutcomeRefreshed     = "REFRESHED"
	OutcomeBenignReuse   = "REFRESH_TOKEN_REUSE_BENIGN"
	OutcomeTerminalReuse = "REFRESH_TOKEN_REUSE_TERMINAL"
)

func ClassifyRefreshReuse(revoked bool, replacedBy string) string {
	if !revoked {
		return OutcomeRefreshed
	}
	if replacedBy != "" {
		return OutcomeBenignReuse
	}
	return OutcomeTerminalReuse
}
