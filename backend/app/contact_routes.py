"""
Contact form routes for the cattle breed identification system
"""
from flask import Blueprint, request, jsonify
from flask_cors import cross_origin
from .email_utils import send_contact_email, validate_contact_form
import logging
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models import User, ContactMessage

logger = logging.getLogger(__name__)

contact_bp = Blueprint('contact', __name__)

@contact_bp.route('/api/contact', methods=['POST', 'OPTIONS'])
@cross_origin()
def submit_contact_form():
    """
    Handle contact form submissions
    
    Expected JSON body:
    {
        "name": "string",
        "email": "string",
        "subject": "string", 
        "message": "string"
    }
    """
    if request.method == 'OPTIONS':
        return jsonify({'status': 'ok'}), 200
    
    try:
        data = request.get_json()
        
        # Extract form data
        name = data.get('name', '').strip()
        email = data.get('email', '').strip()
        subject = data.get('subject', '').strip()
        message = data.get('message', '').strip()
        
        # Validate form data
        is_valid, error_message = validate_contact_form(name, email, subject, message)
        
        if not is_valid:
            return jsonify({
                'success': False,
                'error': error_message
            }), 400
        
        # Send email
        email_sent = send_contact_email(name, email, subject, message)
        # Persist message to DB (safe no-op if DB not configured)
        try:
            msg = ContactMessage(name=name, email=email, subject=subject, message=message)
            db.session.add(msg)
            db.session.commit()
            logger.info(f"Saved contact message from {name} ({email}) to database (id: {msg.id})")
        except Exception as _e:
            # Don't fail the request if DB save fails; just log it
            logger.exception('Failed to save contact message to DB')

        if email_sent:
            logger.info(f"Contact form submission from {name} ({email})")
            return jsonify({
                'success': True,
                'message': 'Your message has been sent successfully!'
            }), 200
        else:
            logger.error(f"Failed to send contact form email from {name} ({email})")
            return jsonify({
                'success': False,
                'error': 'Failed to send message. Please try again later.'
            }), 500
            
    except Exception as e:
        logger.error(f"Error processing contact form: {str(e)}")
        return jsonify({
            'success': False,
            'error': 'An error occurred while processing your request'
        }), 500

@contact_bp.route('/api/contact/test', methods=['GET'])
@cross_origin()
def test_contact():
    """
    Test endpoint to verify contact routes are working
    """
    return jsonify({
        'status': 'ok',
        'message': 'Contact routes are operational',
        'admin_email': 'sonamuskan2005@gmail.com'
    }), 200


@contact_bp.route('/api/admin/messages', methods=['GET'])
@jwt_required(optional=True)
def list_messages():
    """Return contact messages to admin users only"""
    try:
        # Get identity if JWT is present
        try:
            identity = get_jwt_identity()
            if identity:
                user_id = identity.get('id') if isinstance(identity, dict) else identity
                user = User.query.get(user_id)
                # Check if user is admin
                if not user or user.role != 'admin':
                    logger.warning(f'Non-admin user {user_id} attempted to access messages')
                    return jsonify({'error': 'Admin access required'}), 403
            else:
                return jsonify({'error': 'No authorization token provided'}), 401
        except Exception as jwt_err:
            logger.warning(f'JWT error in list_messages: {jwt_err}')
            return jsonify({'error': 'Invalid or missing authorization'}), 401

        msgs = ContactMessage.query.order_by(ContactMessage.created_at.desc()).all()
        out = []
        for m in msgs:
            out.append({
                'id': m.id,
                'name': m.name,
                'email': m.email,
                'subject': m.subject,
                'message': m.message,
                'created_at': m.created_at.isoformat() if m.created_at else None
            })
        logger.info(f'Returning {len(out)} contact messages')
        return jsonify(out), 200
    except Exception as e:
        logger.exception('Error listing messages')
        return jsonify({'error': str(e)}), 500


@contact_bp.route('/api/messages', methods=['GET'])
@cross_origin()
def get_messages_public():
    """
    Public endpoint to get all contact messages (DEV/DEMO only).
    In production, this should be protected or removed.
    """
    try:
        msgs = ContactMessage.query.order_by(ContactMessage.created_at.desc()).all()
        out = []
        for m in msgs:
            out.append({
                'id': m.id,
                'name': m.name,
                'email': m.email,
                'subject': m.subject,
                'message': m.message,
                'created_at': m.created_at.isoformat() if m.created_at else None
            })
        logger.info(f'Public endpoint returning {len(out)} contact messages')
        return jsonify(out), 200
    except Exception as e:
        logger.exception('Error in public messages endpoint')
        return jsonify({'error': str(e)}), 500
