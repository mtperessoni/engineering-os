package ports

import "time"

// Clock returns the current time, so use cases can be tested with a fixed one.
type Clock interface {
	Now() time.Time
}
