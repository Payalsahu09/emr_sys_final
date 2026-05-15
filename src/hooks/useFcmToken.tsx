"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { onMessage, Unsubscribe } from "firebase/messaging";
import { fetchToken, handleTokenRefresh, messaging } from "@/firebase";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

async function getNotificationPermissionAndToken() {
  // Step 1: Check if Notifications are supported in the browser.
  if (!("Notification" in window)) {
    console.info("This browser does not support desktop notification");
    return null;
  }

  // Step 2: Check if permission is already granted.
  if (Notification.permission === "granted") {
    return await fetchToken();
  }

  // Step 3: If permission is not denied, request permission from the user.
  if (Notification.permission !== "denied") {
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      return await fetchToken();
    }
  }

  console.log("Notification permission not granted.");
  return null;
}

const useFcmToken = () => {
  const router = useRouter(); // Initialize the router for navigation.
  const [notificationPermissionStatus, setNotificationPermissionStatus] =
    useState<NotificationPermission | null>(null); // State to store the notification permission status.
  const [token, setToken] = useState<string | null>(null); // State to store the FCM token.
  const isLoading = useRef(false); // Ref to keep track if a token fetch is currently in progress.

  const loadToken = useCallback(async () => {
    // Step 4: Prevent multiple fetches if already fetched or in progress.
    if (isLoading.current) return;

    // Retry logic with a loop instead of recursion
    for (let attempt = 0; attempt <= 3; attempt++) {
      isLoading.current = true; // Mark loading as in progress.
      const token = await getNotificationPermissionAndToken(); // Fetch the token.

      // Step 5: Handle the case where permission is denied.
      if (Notification.permission === "denied") {
        setNotificationPermissionStatus("denied");
        console.info(
          "%cPush Notifications issue - permission denied",
          "color: green; background: #c7c7c7; padding: 8px; font-size: 20px"
        );
        isLoading.current = false;
        return;
      }

      // Step 6: If token was fetched successfully, set it and return
      if (token) {
        setNotificationPermissionStatus(Notification.permission);
        setToken(token);
        isLoading.current = false;
        await handleTokenRefresh();
        return;
      }

      // Step 7: If this was the last attempt, give up
      if (attempt === 3) {
        console.info(
          "%cPush Notifications issue - unable to load token after 3 retries",
          "color: green; background: #c7c7c7; padding: 8px; font-size: 20px"
        );
        isLoading.current = false;
        return;
      }

      // Step 8: Wait a bit before retrying
      console.error("An error occurred while retrieving token. Retrying...");
      isLoading.current = false;
      await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second before retry
    }
  }, []);

  const requestPermission = async () => {
    const token = await getNotificationPermissionAndToken();
    if (Notification.permission === "denied") {
      setNotificationPermissionStatus("denied");
      console.info(
        "%cPush Notifications issue - permission denied",
        "color: green; background: #c7c7c7; padding: 8px; font-size: 20px"
      );
      return;
    }
    // if (token) {
    //   await updateUserToken(token); // Pass the token as a string, not an object
    // }
    if (!token) {
      console.error("An error occurred while retrieving token.");
      return;
    }

    setNotificationPermissionStatus(Notification.permission);
    setToken(token);
    await handleTokenRefresh();
  };

  useEffect(() => {
    // Remove the automatic token loading
    if ("Notification" in window) {
      // eslint-disable-next-line
      loadToken();
    }
  }, [loadToken]);

  useEffect(() => {
    const setupListener = async () => {
      if (!token) return; // Exit if no token is available.

      console.log(`onMessage registered with token ${token}`);
      const m = await messaging();
      if (!m) return;

      // Step 9: Register a listener for incoming FCM messages.
      const unsubscribe = onMessage(m, (payload) => {
        if (Notification.permission !== "granted") return;

        console.log("Foreground push notification received:", payload);
        const link = payload.fcmOptions?.link || payload.data?.link;

        if (link) {
          toast(payload.notification?.title || "New message", {
            description: payload.notification?.body,
            action: {
              label: "Visit",
              onClick: () => {
                if (link) {
                  router.push(link);
                }
              },
            },
          });
        } else {
          toast(payload.notification?.title || "New message", {
            description: payload.notification?.body,
          });
        }

        // --------------------------------------------
        // Disable this if you only want toast notifications.
        const n = new Notification(
          payload.notification?.title || "New message",
          {
            body: payload.notification?.body || "This is a new message",
            data: link ? { url: link } : undefined,
          }
        );

        // Step 10: Handle notification click event to navigate to a link if present.
        n.onclick = (event) => {
          event.preventDefault();
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const link = (event.target as any)?.data?.url;
          if (link) {
            router.push(link);
          } else {
            console.log("No link found in the notification payload");
          }
        };
        // --------------------------------------------
      });

      return unsubscribe;
    };

    let unsubscribe: Unsubscribe | null = null;

    setupListener().then((unsub) => {
      if (unsub) {
        unsubscribe = unsub;
      }
    });

    // Step 11: Cleanup the listener when the component unmounts.
    return () => unsubscribe?.();
  }, [token, router]); // Removed toast from dependencies

  return { token, notificationPermissionStatus, requestPermission }; // Return the token and permission status.
};

export default useFcmToken;