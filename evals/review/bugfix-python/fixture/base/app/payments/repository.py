def event_seen(cursor, event_id):
    cursor.execute("SELECT 1 FROM provider_events WHERE event_id = %s", (event_id,))
    return cursor.fetchone() is not None


def remember_event(cursor, event_id):
    cursor.execute(
        "INSERT INTO provider_events (event_id, received_at) VALUES (%s, now())",
        (event_id,),
    )
