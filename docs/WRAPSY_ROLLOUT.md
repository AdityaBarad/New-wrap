# Wrapsy rollout

## Deployment order

1. Back up Supabase tables and storage. Test in a separate Supabase project and Vercel preview first.
2. Configure server-only environment variables in Vercel.
   - SUPABASE_SERVICE_ROLE_KEY for the server database and private storage.
   - ADMIN_USERNAME and ADMIN_PASSWORD for the admin area. Use a strong unique password.
   - WRAP_ACCESS_SECRET with at least 32 random characters for private Wrap sessions.
   - RAZORPAY_WEBHOOK_SECRET with a strong unique value.
   - Keep the existing Firebase project ID, Razorpay keys, Groq keys and Cloudflare image credentials configured.
3. Review existing duplicate payment IDs. Apply migrations/secure_payment_fulfillment.sql, migrations/lock_down_wrap_data.sql and migrations/fulfillment_jobs.sql in that order.
4. Configure the Razorpay payment.captured webhook to POST to https://www.wrapsy.co/api/razorpay/webhook with the matching secret. Test in Razorpay test mode first.
5. Checkout triggers fulfillment immediately. There is no scheduled retry worker. Monitor pending fulfillment jobs and arrange manual recovery if checkout closes or processing fails.
6. Deploy the matching application. The privacy migration disables public access to the storage bucket and revokes anonymous table access. Coordinate the migration with deployment to avoid downtime.
7. Verify that no additional Supabase storage policies grant access to wrap-assets. Check existing public asset URLs and legacy external URLs. The app signs recognized Supabase asset paths on read. Previously shared raw public URLs stop working once the bucket is private.
8. Only enable homepage showcase for Wraps with explicit customer permission using the admin editor. The default is off.

## Verification checklist

- Sign in with a real Firebase phone verification and create a draft with three photos.
- Test both plans in Razorpay test mode, including closing the browser after payment. Confirm the webhook creates one payment and one fulfillment job. Without the checkout request, the job remains pending until manually processed.
- Check that Elite opens after generation. Basic requires manual review and activation in admin.
- Verify private Wrap links require the password before story data or photo URLs are returned. Check previews, expired sessions, and admin access.
- Confirm an unauthenticated request cannot list wraps, upload assets, call generation, or edit admin data.
- Test old Wrap links, signed photos, mobile layout, keyboard controls, and the Meta consent and Purchase event flow.
- Monitor failed jobs in wrap_fulfillment_jobs. Jobs stop being claimed after eight attempts. Investigate and reset attempts and state manually after resolving the cause.

## Operational limits

The app uses HTTP Basic authentication with server-configured credentials for the admin area. Consider replacing it with individual staff accounts and MFA as the team grows. Firebase token verification checks signature, issuer, audience and expiry. Revoked sessions remain valid until token expiry unless Firebase revocation checks are added.

Image fallback to Pollinations is disabled unless ALLOW_EXTERNAL_IMAGE_FALLBACK=true. Enabling it sends image prompts to that provider. Private image links expire after one hour and are renewed when a Wrap page is loaded.

Scheduled gift delivery, video export and a full customer self-service deletion workflow remain future product work. Basic delivery requires an operator to activate the reviewed Wrap.
