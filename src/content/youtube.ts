import { scoreComments } from "./classification-client";
import { CommentModerator } from "./comment-moderator";
import { loadNoticeLabels } from "./notice-labels";
import { youtubeAdapter } from "./sites/youtube-adapter";

new CommentModerator(youtubeAdapter, scoreComments, loadNoticeLabels()).start();
