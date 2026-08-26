-- PROFILES TABLE
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  bio TEXT,
  country TEXT,
  avatar_url TEXT,
  phone TEXT,
  verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view all profiles" ON profiles
  FOR SELECT USING (TRUE);

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- ROOMS TABLE
CREATE TABLE rooms (
  id BIGSERIAL PRIMARY KEY,
  room_id TEXT UNIQUE NOT NULL,
  activity TEXT NOT NULL,
  creator_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  peer_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status TEXT CHECK (status IN ('waiting', 'active', 'closed')) DEFAULT 'waiting',
  created_at TIMESTAMP DEFAULT NOW(),
  started_at TIMESTAMP,
  ended_at TIMESTAMP,
  duration_seconds INTEGER,
  
  UNIQUE (creator_id, started_at)
);

ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view rooms" ON rooms
  FOR SELECT USING (TRUE);

-- SIGNALS TABLE (for WebRTC signaling)
CREATE TABLE signals (
  id BIGSERIAL PRIMARY KEY,
  room_id TEXT REFERENCES rooms(room_id) ON DELETE CASCADE,
  from_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  to_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT CHECK (type IN ('offer', 'answer', 'candidate')),
  data JSONB,
  processed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE signals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view signals sent to them" ON signals
  FOR SELECT USING (to_id = auth.uid());

CREATE POLICY "Users can insert signals" ON signals
  FOR INSERT WITH CHECK (from_id = auth.uid());

-- FEEDBACK TABLE
CREATE TABLE feedback (
  id BIGSERIAL PRIMARY KEY,
  room_id TEXT REFERENCES rooms(room_id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  message TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view feedback for their rooms" ON feedback
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert feedback" ON feedback
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- REPORTS TABLE (for safety/moderation)
CREATE TABLE reports (
  id BIGSERIAL PRIMARY KEY,
  room_id TEXT REFERENCES rooms(room_id) ON DELETE SET NULL,
  reporter_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  reported_user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT CHECK (status IN ('pending', 'reviewing', 'resolved', 'dismissed')) DEFAULT 'pending',
  moderator_notes TEXT,
  action_taken TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  reviewed_at TIMESTAMP,
  resolved_at TIMESTAMP
);

ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all reports" ON reports
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() AND profiles.email LIKE '%@admin%'
    )
  );

CREATE POLICY "Users can view their own reports" ON reports
  FOR SELECT USING (reporter_id = auth.uid() OR reported_user_id = auth.uid());

CREATE POLICY "Users can insert reports" ON reports
  FOR INSERT WITH CHECK (reporter_id = auth.uid());

-- BLOCKS TABLE (for blocking unwanted users)
CREATE TABLE blocks (
  id BIGSERIAL PRIMARY KEY,
  blocker_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  blocked_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  reason TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  
  UNIQUE (blocker_id, blocked_id)
);

ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own blocks" ON blocks
  FOR SELECT USING (blocker_id = auth.uid());

CREATE POLICY "Users can create blocks" ON blocks
  FOR INSERT WITH CHECK (blocker_id = auth.uid());

-- SESSIONS TABLE (for session history)
CREATE TABLE sessions (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  activity TEXT,
  duration_seconds INTEGER,
  started_at TIMESTAMP,
  ended_at TIMESTAMP,
  session_quality TEXT CHECK (session_quality IN ('excellent', 'good', 'fair', 'poor')),
  created_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own sessions" ON sessions
  FOR SELECT USING (user_id = auth.uid());

-- CONTACTS TABLE (saved connections)
CREATE TABLE contacts (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  activity TEXT,
  room_id TEXT,
  notes TEXT,
  saved_at TIMESTAMP DEFAULT NOW(),
  last_contacted TIMESTAMP,
  contact_status TEXT CHECK (contact_status IN ('active', 'inactive', 'blocked')) DEFAULT 'active',
  
  UNIQUE (user_id, contact_id)
);

ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own contacts" ON contacts
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can add contacts" ON contacts
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own contacts" ON contacts
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete their own contacts" ON contacts
  FOR DELETE USING (user_id = auth.uid());

-- PLANS/IDEAS TABLE (collaborative workspace)
CREATE TABLE plans (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  room_id TEXT,
  title TEXT NOT NULL,
  description TEXT,
  idea_type TEXT CHECK (idea_type IN ('plan', 'idea', 'sketch', 'project', 'task', 'brainstorm')),
  content JSONB,
  status TEXT CHECK (status IN ('draft', 'active', 'completed', 'archived')) DEFAULT 'active',
  priority INTEGER DEFAULT 1,
  due_date TIMESTAMP,
  collaborators TEXT[] DEFAULT '{}',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own plans" ON plans
  FOR SELECT USING (user_id = auth.uid() OR auth.uid() = ANY(collaborators));

CREATE POLICY "Users can create plans" ON plans
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own plans" ON plans
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete their own plans" ON plans
  FOR DELETE USING (user_id = auth.uid());

-- REMINDERS TABLE (notification system)
CREATE TABLE reminders (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  plan_id BIGINT REFERENCES plans(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  reminder_type TEXT CHECK (reminder_type IN ('plan_due', 'follow_up', 'meeting', 'custom')) DEFAULT 'custom',
  scheduled_time TIMESTAMP NOT NULL,
  sent_at TIMESTAMP,
  status TEXT CHECK (status IN ('pending', 'sent', 'dismissed', 'completed')) DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own reminders" ON reminders
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can create reminders" ON reminders
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own reminders" ON reminders
  FOR UPDATE USING (user_id = auth.uid());

-- USER AGREEMENTS TABLE (terms acceptance)
CREATE TABLE user_agreements (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  agreement_type TEXT NOT NULL,
  agreement_version TEXT DEFAULT '1.0',
  terms_text TEXT,
  privacy_policy TEXT,
  code_of_conduct TEXT,
  accepted_at TIMESTAMP DEFAULT NOW(),
  ip_address INET,
  user_agent TEXT,
  
  UNIQUE (user_id, agreement_type)
);

ALTER TABLE user_agreements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own agreements" ON user_agreements
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can accept agreements" ON user_agreements
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- FEEDBACK DETAILS TABLE (enhanced feedback)
CREATE TABLE feedback_details (
  id BIGSERIAL PRIMARY KEY,
  room_id TEXT REFERENCES rooms(room_id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  paired_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  video_quality INTEGER CHECK (video_quality >= 1 AND video_quality <= 5),
  audio_quality INTEGER CHECK (audio_quality >= 1 AND audio_quality <= 5),
  conversation_quality INTEGER CHECK (conversation_quality >= 1 AND conversation_quality <= 5),
  would_reconnect BOOLEAN DEFAULT TRUE,
  message TEXT,
  issues TEXT[] DEFAULT '{}',
  suggestions TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE feedback_details ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view feedback for their rooms" ON feedback_details
  FOR SELECT USING (user_id = auth.uid() OR paired_user_id = auth.uid());

CREATE POLICY "Users can submit feedback" ON feedback_details
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- INDEXES
CREATE INDEX idx_rooms_activity ON rooms(activity);
CREATE INDEX idx_rooms_status ON rooms(status);
CREATE INDEX idx_rooms_creator ON rooms(creator_id);
CREATE INDEX idx_signals_room ON signals(room_id);
CREATE INDEX idx_signals_to_user ON signals(to_id);
CREATE INDEX idx_feedback_room ON feedback(room_id);
CREATE INDEX idx_feedback_user ON feedback(user_id);
CREATE INDEX idx_reports_status ON reports(status);
CREATE INDEX idx_reports_reported ON reports(reported_user_id);
CREATE INDEX idx_blocks_blocker ON blocks(blocker_id);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_contacts_user ON contacts(user_id);
CREATE INDEX idx_contacts_contact ON contacts(contact_id);
CREATE INDEX idx_plans_user ON plans(user_id);
CREATE INDEX idx_plans_status ON plans(status);
CREATE INDEX idx_plans_due_date ON plans(due_date);
CREATE INDEX idx_reminders_user ON reminders(user_id);
CREATE INDEX idx_reminders_plan ON reminders(plan_id);
CREATE INDEX idx_reminders_scheduled ON reminders(scheduled_time);
CREATE INDEX idx_reminders_status ON reminders(status);
CREATE INDEX idx_agreements_user ON user_agreements(user_id);
CREATE INDEX idx_feedback_details_room ON feedback_details(room_id);
CREATE INDEX idx_feedback_details_user ON feedback_details(user_id);

-- FUNCTION: Update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- FUNCTION: Auto-close inactive rooms after 1 hour
CREATE OR REPLACE FUNCTION close_inactive_rooms()
RETURNS void AS $$
BEGIN
  UPDATE rooms
  SET status = 'closed', ended_at = NOW()
  WHERE status = 'active' 
    AND started_at < NOW() - INTERVAL '1 hour';
END;
$$ LANGUAGE plpgsql;

-- FUNCTION: Get activity stats
CREATE OR REPLACE FUNCTION get_activity_stats()
RETURNS TABLE (activity TEXT, count BIGINT, avg_duration NUMERIC) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    rooms.activity,
    COUNT(*)::BIGINT,
    AVG(rooms.duration_seconds)::NUMERIC
  FROM rooms
  WHERE rooms.status = 'closed'
    AND rooms.ended_at > NOW() - INTERVAL '30 days'
  GROUP BY rooms.activity
  ORDER BY count DESC;
END;
$$ LANGUAGE plpgsql;

-- Views for easy queries
CREATE VIEW active_rooms AS
SELECT 
  r.room_id,
  r.activity,
  p1.full_name as creator_name,
  p2.full_name as peer_name,
  r.started_at,
  EXTRACT(EPOCH FROM (NOW() - r.started_at))::INTEGER as duration_seconds
FROM rooms r
LEFT JOIN profiles p1 ON r.creator_id = p1.id
LEFT JOIN profiles p2 ON r.peer_id = p2.id
WHERE r.status = 'active';

CREATE VIEW user_stats AS
SELECT 
  p.id,
  p.email,
  p.full_name,
  COUNT(DISTINCT r.room_id)::INTEGER as total_sessions,
  AVG(r.duration_seconds)::NUMERIC as avg_session_duration,
  MAX(r.ended_at) as last_session
FROM profiles p
LEFT JOIN rooms r ON (p.id = r.creator_id OR p.id = r.peer_id) AND r.status = 'closed'
GROUP BY p.id, p.email, p.full_name;

CREATE VIEW user_contacts_stats AS
SELECT 
  c.user_id,
  COUNT(*)::INTEGER as total_contacts,
  COUNT(CASE WHEN c.contact_status = 'active' THEN 1 END)::INTEGER as active_contacts,
  MAX(c.last_contacted) as last_contact_time
FROM contacts c
GROUP BY c.user_id;

CREATE VIEW upcoming_reminders AS
SELECT 
  r.id,
  r.user_id,
  r.title,
  r.description,
  r.scheduled_time,
  p.title as plan_title,
  EXTRACT(EPOCH FROM (r.scheduled_time - NOW()))::INTEGER as seconds_until_reminder
FROM reminders r
LEFT JOIN plans p ON r.plan_id = p.id
WHERE r.status = 'pending' AND r.scheduled_time <= NOW() + INTERVAL '24 hours'
ORDER BY r.scheduled_time ASC;

-- GRANT PERMISSIONS
GRANT SELECT ON profiles TO authenticated;
GRANT SELECT ON rooms TO authenticated;
GRANT SELECT ON sessions TO authenticated;
GRANT SELECT ON active_rooms TO authenticated;
GRANT SELECT ON user_stats TO authenticated;
