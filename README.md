# MedAlloc

MedAlloc is a web application for hospital bed management. This starter project includes user authentication (login and registration) with Google, and a basic user dashboard.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
```

Open [http://localhost:9002](http://localhost:9002) with your browser to see the result.

## Environment Variables

This project uses Firebase for authentication and database services. You will need to create a `.env.local` file in the root of the project and add your Firebase project configuration:

```
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_auth_domain
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_storage_bucket
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=your_measurement_id
```

## Features

-   **Authentication**: Users can sign up and log in using their Google account.
-   **User Roles**: New users are automatically assigned a 'user' role in the Firestore database.
-   **Dashboard**: A protected dashboard page is available to authenticated users.
