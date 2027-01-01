import { detectAbuse } from "./abuse-detection-client";
import { CommentModerator } from "./comment-moderator";
import { loadNoticeLabels } from "./notice-labels";
import { youtubeAdapter } from "./sites/youtube-adapter";

new CommentModerator(youtubeAdapter, detectAbuse, loadNoticeLabels()).start();
