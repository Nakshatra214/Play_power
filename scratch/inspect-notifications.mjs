import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL);

async function main() {
  const res = await sql`
    SELECT routine_name, routine_definition 
    FROM information_schema.routines 
    WHERE routine_name = 'notify_booking_status_change'
  `;
  console.log("Routine:", res);

  // Update notifications where href is null but metadata->>'booking_id' exists
  const updated = await sql`
    UPDATE notifications
    SET href = '/trips/' || (metadata->>'booking_id')
    WHERE href IS NULL AND metadata->>'booking_id' IS NOT NULL
    RETURNING id, title, href
  `;
  console.log("Updated null href notifications:", updated);

  // Update the trigger function so new booking status notifications include href
  await sql`
    CREATE OR REPLACE FUNCTION public.notify_booking_status_change()
    RETURNS TRIGGER
    LANGUAGE plpgsql
    AS $$
    BEGIN
      IF NEW.status = 'confirmed' AND OLD.status IS DISTINCT FROM 'confirmed' THEN
        INSERT INTO public.notifications (user_id, type, title, body, href, metadata)
        VALUES (
          NEW.guest_id, 
          'booking_confirmed', 
          'Your booking is confirmed',
          'Your reservation has been confirmed.', 
          '/trips/' || NEW.id,
          jsonb_build_object('booking_id', NEW.id)
        );
      ELSIF NEW.status = 'cancelled' AND OLD.status IS DISTINCT FROM 'cancelled' THEN
        INSERT INTO public.notifications (user_id, type, title, body, href, metadata)
        VALUES (
          NEW.guest_id, 
          'booking_cancelled', 
          'Your booking was cancelled',
          'Your reservation has been cancelled.', 
          '/trips/' || NEW.id,
          jsonb_build_object('booking_id', NEW.id)
        );
      END IF;
      RETURN NEW;
    END;
    $$;
  `;
  console.log("Trigger function updated to include href!");

  await sql.end();
}

main().catch(console.error);
