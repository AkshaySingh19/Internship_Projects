# Project 2: Social Media Dashboard

## Stack & Layout
- Backend: Node.js, Express.js, Mongoose, dotenv, cors, helmet, bcrypt, jsonwebtoken, express-validator, multer, cloudinary, socket.io, redis
- Frontend: React with Vite (JavaScript), React Router, Axios, Tailwind CSS, socket.io-client, recharts
- Models: User (username, email, password, bio, avatar, followers, following), Post (author, text, image, likes, createdAt), Comment (post, author, text), Message (sender, receiver, text, createdAt), Notification (user, type, from, post, read, createdAt).

## Steps

### Step 1. Setup, login and profiles
Create the server and client as in the common setup. Build register and login with JWT. Build a profile page with name, bio and avatar, and an edit-profile form. Upload images with Multer to Cloudinary (free tier) and save only the image URL in MongoDB.
Check: you can change your avatar, and uploading a file that is not an image or is larger than 5 MB shows an error.

### Step 2. Posts and feed
Add posts with text and an optional image. Build a create-post box, a post card, a profile page that lists the user's posts, and a home feed with the newest posts first and a "Load more" button. Only the author can delete a post.
Check: posts show up on the feed and profile, and another user's delete request is rejected by the server.

### Step 3. Follow, like and comment
Add follow and unfollow (a user cannot follow themselves), and change the home feed to show posts from followed users. Add like and unlike buttons with a live count, and comments under each post. Update the UI immediately when the user clicks, and undo it if the server returns an error.
Check: clicking like twice does not count twice, and the follower numbers on both profiles are correct.

### Step 4. Real-time messaging with Socket.IO
Add Socket.IO to the Express server and socket.io-client to React. Verify the JWT when a socket connects. Each user joins a room named after their user id. When a user sends a message, save it to MongoDB first, then emit it to the receiver's room. Build a chat page with a list of conversations, a message window, and a "typing..." indicator.
Check: two browsers (one in a private window) chat instantly, old messages load after a refresh, and you cannot read a conversation you are not part of.

### Step 5. Notifications with Redis (add-on)
Run Redis locally with Docker, or use a free cloud Redis. Whenever someone follows, likes, comments or messages a user, save a Notification in MongoDB, add 1 to that user's unread counter in Redis, publish an event on a Redis channel, and have the Socket.IO server send it to that user's room. Build a bell icon with an unread badge, a dropdown list, and a "mark all as read" button that resets the counter.
Check: a like from another account makes the bell badge update without refreshing, liking your own post creates no notification, and the unread count is correct after a server restart.

### Step 6. Analytics dashboard
Build a dashboard page for the logged-in user with cards for total posts, likes, comments and followers, a line chart of likes and comments per day for the last 30 days, and a table of the top 5 posts by engagement. Use MongoDB aggregation on the server and Recharts on the client. Add a date range selector.
Check: the numbers match what you count by hand on your own account, and a new account shows an empty-state message instead of errors.
