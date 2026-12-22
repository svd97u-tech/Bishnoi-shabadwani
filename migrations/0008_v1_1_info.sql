update site_config
set payload = jsonb_set(payload, '{appVersion}', '"बिश्नोई शब्दवाणी v1.1"'::jsonb, true),
    updated_at = now()
where key = 'about_sahayog_info'
  and (
    coalesce(payload->>'appVersion', '') = ''
    or payload->>'appVersion' like '%v1.0%'
  );
