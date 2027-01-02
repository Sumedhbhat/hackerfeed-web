import { getTraceId } from "@hackerfeed/runtime/logger";
import { Button } from "@hackerfeed/ui/atoms/Button";
import { EmptyState } from "@hackerfeed/ui/molecules/EmptyState";
import { TraceIdNote } from "@hackerfeed/ui/molecules/TraceIdNote";

export function FeedError({ onRetry }: { onRetry: () => void }) {
	return (
		<EmptyState
			kicker="Feed unavailable"
			title="Couldn't load your feed."
			headingSize="section"
			description="None of your sources answered. Check your connection and try again."
			action={
				<Button variant="secondary" onClick={onRetry}>
					Retry &rarr;
				</Button>
			}
		>
			<TraceIdNote traceId={getTraceId()} />
		</EmptyState>
	);
}
