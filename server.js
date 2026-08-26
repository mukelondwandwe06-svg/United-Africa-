import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
import jwt from 'jsonwebtoken';

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Supabase client
const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
);

// Email transporter
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
});

// ==================== MIDDLEWARE ====================
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'No token provided' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

// ==================== AUTH ENDPOINTS ====================
app.post('/auth/signup', async (req, res) => {
    try {
        const { email, password, full_name } = req.body;

        // Create user in Supabase Auth
        const { data, error } = await supabase.auth.admin.createUser({
            email,
            password,
            email_confirm: false,
            user_metadata: { full_name }
        });

        if (error) throw error;

        // Store profile
        await supabase.from('profiles').insert({
            id: data.user.id,
            email,
            full_name,
            verified: false,
            created_at: new Date().toISOString()
        });

        // Store agreement acceptance
        await supabase.from('user_agreements').insert({
            user_id: data.user.id,
            agreement_type: 'terms_of_service',
            agreement_version: '1.0',
            accepted_at: new Date().toISOString(),
            user_agent: req.get('user-agent')
        });

        await supabase.from('user_agreements').insert({
            user_id: data.user.id,
            agreement_type: 'privacy_policy',
            agreement_version: '1.0',
            accepted_at: new Date().toISOString(),
            user_agent: req.get('user-agent')
        });

        // Send verification email
        await transporter.sendMail({
            from: process.env.SMTP_USER,
            to: email,
            subject: '🌍 Welcome to United Africa - Verify Your Email',
            html: `
                <h2>Welcome to United Africa!</h2>
                <p>Hello ${full_name},</p>
                <p>Thank you for signing up. Please verify your email by clicking the link below:</p>
                <p><a href="${process.env.APP_URL}/verify?token=${data.user.id}">Verify Email</a></p>
                <p>If you didn't sign up, please ignore this email.</p>
            `
        });

        res.json({ 
            success: true, 
            message: 'Account created. Check your email to verify.',
            user: { id: data.user.id, email, full_name }
        });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.post('/auth/signin', async (req, res) => {
    try {
        const { email, password } = req.body;

        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) throw error;

        // Generate JWT token
        const token = jwt.sign(
            { sub: data.user.id, email: data.user.email },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({ 
            success: true, 
            token,
            user: data.user
        });
    } catch (error) {
        res.status(401).json({ error: 'Invalid credentials' });
    }
});

app.post('/auth/logout', authenticateToken, (req, res) => {
    res.json({ success: true, message: 'Logged out' });
});

// ==================== USER ENDPOINTS ====================
app.get('/user/:id', authenticateToken, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', req.params.id)
            .single();

        if (error) throw error;

        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/user/:id', authenticateToken, async (req, res) => {
    try {
        const { full_name, avatar_url, bio, location } = req.body;

        const { data, error } = await supabase
            .from('profiles')
            .update({ full_name, avatar_url, bio, location })
            .eq('id', req.params.id)
            .select();

        if (error) throw error;

        res.json({ success: true, user: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==================== ROOMS ENDPOINTS ====================
app.post('/rooms/create', authenticateToken, async (req, res) => {
    try {
        const { activity, room_id } = req.body;

        const { data, error } = await supabase
            .from('rooms')
            .insert({
                room_id,
                activity,
                creator_id: req.user.sub,
                status: 'active',
                started_at: new Date().toISOString()
            })
            .select();

        if (error) throw error;

        res.json({ success: true, room: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/rooms/:roomId/join', authenticateToken, async (req, res) => {
    try {
        const { roomId } = req.params;

        const { data, error } = await supabase
            .from('rooms')
            .update({ 
                peer_id: req.user.sub,
                status: 'active'
            })
            .eq('room_id', roomId)
            .select();

        if (error) throw error;

        res.json({ success: true, room: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/rooms/:roomId/close', authenticateToken, async (req, res) => {
    try {
        const { duration_seconds } = req.body;

        const { data, error } = await supabase
            .from('rooms')
            .update({ 
                status: 'closed',
                ended_at: new Date().toISOString(),
                duration_seconds
            })
            .eq('room_id', req.params.roomId)
            .select();

        if (error) throw error;

        // Log session
        if (data[0]) {
            await supabase.from('sessions').insert({
                user_id: req.user.sub,
                activity: data[0].activity,
                duration_seconds,
                started_at: data[0].started_at,
                ended_at: new Date().toISOString()
            });
        }

        res.json({ success: true, room: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==================== SIGNALING ENDPOINTS ====================
app.post('/signal/offer', authenticateToken, async (req, res) => {
    try {
        const { room_id, to_id, offer } = req.body;

        const { data, error } = await supabase
            .from('signals')
            .insert({
                room_id,
                from_id: req.user.sub,
                to_id,
                signal_type: 'offer',
                signal_data: offer
            })
            .select();

        if (error) throw error;

        res.json({ success: true, signal: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/signal/answer', authenticateToken, async (req, res) => {
    try {
        const { room_id, to_id, answer } = req.body;

        const { data, error } = await supabase
            .from('signals')
            .insert({
                room_id,
                from_id: req.user.sub,
                to_id,
                signal_type: 'answer',
                signal_data: answer
            })
            .select();

        if (error) throw error;

        res.json({ success: true, signal: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/signal/candidate', authenticateToken, async (req, res) => {
    try {
        const { room_id, to_id, candidate } = req.body;

        const { data, error } = await supabase
            .from('signals')
            .insert({
                room_id,
                from_id: req.user.sub,
                to_id,
                signal_type: 'candidate',
                signal_data: candidate
            })
            .select();

        if (error) throw error;

        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/signal/:userId', authenticateToken, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('signals')
            .select('*')
            .eq('to_id', req.params.userId)
            .order('created_at', { ascending: false })
            .limit(10);

        if (error) throw error;

        res.json(data || []);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==================== FEEDBACK ENDPOINTS ====================
app.post('/feedback', authenticateToken, async (req, res) => {
    try {
        const { room_id, paired_user_id, rating, video_quality, audio_quality, conversation_quality, would_reconnect, message, issues, suggestions } = req.body;

        const { data, error } = await supabase
            .from('feedback_details')
            .insert({
                room_id,
                user_id: req.user.sub,
                paired_user_id,
                rating,
                video_quality,
                audio_quality,
                conversation_quality,
                would_reconnect,
                message,
                issues: issues || [],
                suggestions,
                created_at: new Date().toISOString()
            })
            .select();

        if (error) throw error;

        res.json({ success: true, feedback: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/feedback/:roomId', authenticateToken, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('feedback_details')
            .select('*')
            .eq('room_id', req.params.roomId)
            .order('created_at', { ascending: false });

        if (error) throw error;

        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==================== CONTACTS ENDPOINTS ====================
app.post('/contacts/add', authenticateToken, async (req, res) => {
    try {
        const { contact_id, activity, room_id, notes } = req.body;

        const { data, error } = await supabase
            .from('contacts')
            .insert({
                user_id: req.user.sub,
                contact_id,
                activity,
                room_id,
                notes,
                saved_at: new Date().toISOString(),
                contact_status: 'active'
            })
            .select();

        if (error) throw error;

        res.json({ success: true, contact: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/contacts', authenticateToken, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('contacts')
            .select(`
                *,
                contact:contact_id(id, full_name, email, avatar_url)
            `)
            .eq('user_id', req.user.sub)
            .eq('contact_status', 'active')
            .order('last_contacted', { ascending: false });

        if (error) throw error;

        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/contacts/:id', authenticateToken, async (req, res) => {
    try {
        const { notes, last_contacted } = req.body;

        const { data, error } = await supabase
            .from('contacts')
            .update({
                notes,
                last_contacted: last_contacted || new Date().toISOString()
            })
            .eq('id', req.params.id)
            .eq('user_id', req.user.sub)
            .select();

        if (error) throw error;

        res.json({ success: true, contact: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/contacts/:id', authenticateToken, async (req, res) => {
    try {
        const { error } = await supabase
            .from('contacts')
            .delete()
            .eq('id', req.params.id)
            .eq('user_id', req.user.sub);

        if (error) throw error;

        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==================== PLANS/IDEAS ENDPOINTS ====================
app.post('/plans', authenticateToken, async (req, res) => {
    try {
        const { title, description, idea_type, due_date, priority, status } = req.body;

        const { data, error } = await supabase
            .from('plans')
            .insert({
                user_id: req.user.sub,
                title,
                description,
                idea_type,
                due_date,
                priority: priority || 3,
                status: status || 'draft',
                created_at: new Date().toISOString()
            })
            .select();

        if (error) throw error;

        res.json({ success: true, plan: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/plans', authenticateToken, async (req, res) => {
    try {
        const { status } = req.query;
        let query = supabase
            .from('plans')
            .select('*')
            .eq('user_id', req.user.sub);

        if (status) {
            query = query.in('status', status.split(','));
        }

        const { data, error } = await query.order('due_date', { ascending: true });

        if (error) throw error;

        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/plans/:id', authenticateToken, async (req, res) => {
    try {
        const { title, description, idea_type, due_date, priority, status, content } = req.body;

        const { data, error } = await supabase
            .from('plans')
            .update({
                title,
                description,
                idea_type,
                due_date,
                priority,
                status,
                content,
                updated_at: new Date().toISOString()
            })
            .eq('id', req.params.id)
            .eq('user_id', req.user.sub)
            .select();

        if (error) throw error;

        res.json({ success: true, plan: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/plans/:id', authenticateToken, async (req, res) => {
    try {
        const { error } = await supabase
            .from('plans')
            .delete()
            .eq('id', req.params.id)
            .eq('user_id', req.user.sub);

        if (error) throw error;

        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==================== REMINDERS ENDPOINTS ====================
app.post('/reminders', authenticateToken, async (req, res) => {
    try {
        const { title, description, reminder_type, scheduled_time, plan_id } = req.body;

        const { data, error } = await supabase
            .from('reminders')
            .insert({
                user_id: req.user.sub,
                title,
                description,
                reminder_type: reminder_type || 'custom',
                scheduled_time,
                plan_id,
                status: 'pending',
                created_at: new Date().toISOString()
            })
            .select();

        if (error) throw error;

        res.json({ success: true, reminder: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/reminders', authenticateToken, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('reminders')
            .select(`
                *,
                plan:plan_id(title, description)
            `)
            .eq('user_id', req.user.sub)
            .eq('status', 'pending')
            .order('scheduled_time', { ascending: true });

        if (error) throw error;

        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/reminders/:id', authenticateToken, async (req, res) => {
    try {
        const { status, scheduled_time } = req.body;

        const { data, error } = await supabase
            .from('reminders')
            .update({
                status,
                scheduled_time: scheduled_time || undefined,
                sent_at: status === 'sent' ? new Date().toISOString() : undefined
            })
            .eq('id', req.params.id)
            .eq('user_id', req.user.sub)
            .select();

        if (error) throw error;

        res.json({ success: true, reminder: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/reminders/:id', authenticateToken, async (req, res) => {
    try {
        const { error } = await supabase
            .from('reminders')
            .delete()
            .eq('id', req.params.id)
            .eq('user_id', req.user.sub);

        if (error) throw error;

        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==================== AGREEMENTS ENDPOINTS ====================
app.post('/agreements/accept', authenticateToken, async (req, res) => {
    try {
        const { agreement_type, agreement_version, terms_text, privacy_policy, code_of_conduct } = req.body;

        const { data, error } = await supabase
            .from('user_agreements')
            .insert({
                user_id: req.user.sub,
                agreement_type,
                agreement_version: agreement_version || '1.0',
                terms_text,
                privacy_policy,
                code_of_conduct,
                accepted_at: new Date().toISOString(),
                user_agent: req.get('user-agent')
            })
            .select();

        if (error) throw error;

        res.json({ success: true, agreement: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/agreements', authenticateToken, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('user_agreements')
            .select('*')
            .eq('user_id', req.user.sub)
            .order('accepted_at', { ascending: false });

        if (error) throw error;

        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==================== SESSIONS ENDPOINTS ====================
app.post('/sessions', authenticateToken, async (req, res) => {
    try {
        const { activity, duration_seconds, started_at, ended_at, session_quality } = req.body;

        const { data, error } = await supabase
            .from('sessions')
            .insert({
                user_id: req.user.sub,
                activity,
                duration_seconds,
                started_at,
                ended_at,
                session_quality,
                created_at: new Date().toISOString()
            })
            .select();

        if (error) throw error;

        res.json({ success: true, session: data[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/sessions', authenticateToken, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('sessions')
            .select('*')
            .eq('user_id', req.user.sub)
            .order('created_at', { ascending: false });

        if (error) throw error;

        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/stats', authenticateToken, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('user_stats')
            .select('*')
            .eq('id', req.user.sub)
            .single();

        if (error) throw error;

        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==================== ERROR HANDLING ====================
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

// ==================== START SERVER ====================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🌍 United Africa server running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

export default app;
