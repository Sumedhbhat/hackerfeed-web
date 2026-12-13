import { PageContainer } from "../atoms/PageContainer";
import { Skeleton, SkeletonGroup } from "../atoms/Skeleton";
import { CommentSkeleton } from "./CommentSkeleton";

export function StoryPageSkeleton() {
	return (
		<PageContainer>
			<output
				aria-label="Loading story"
				aria-busy="true"
				className="block max-w-[72ch]"
			>
				<SkeletonGroup>
					<div className="flex flex-col gap-4">
						<Skeleton width="4rem" height="md" opacity={0.5} />
						<Skeleton width="14rem" height="xs" opacity={0.5} />
						<Skeleton width="85%" height="xl" shape="block" opacity={0.7} />
						<Skeleton width="55%" height="xl" shape="block" opacity={0.6} />
						<div className="flex flex-wrap gap-2">
							<Skeleton
								width="8rem"
								height="control"
								shape="block"
								opacity={0.4}
							/>
							<Skeleton
								width="6rem"
								height="control"
								shape="block"
								opacity={0.3}
							/>
						</div>
					</div>
				</SkeletonGroup>
				<div className="mt-8">
					<SkeletonGroup>
						<Skeleton width="8rem" height="lg" opacity={0.5} />
					</SkeletonGroup>
					<CommentSkeleton />
					<CommentSkeleton />
					<CommentSkeleton />
				</div>
			</output>
		</PageContainer>
	);
}
