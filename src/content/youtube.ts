import { scoreComments } from "./classification-client";
import { CommentModerator } from "./comment-moderator";
import { youtubeAdapter } from "./sites/youtube-adapter";

new CommentModerator(youtubeAdapter, scoreComments).start();
