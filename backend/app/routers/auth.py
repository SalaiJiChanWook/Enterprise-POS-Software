from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .. import auth, crud, models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/login", response_model=schemas.TokenResponse)
def login(req: schemas.LoginRequest, db: Session = Depends(get_db)):
    clean_username = req.username.strip()
    user = db.query(models.User).filter(models.User.username == clean_username).first()
    if not user or not auth.verify_password(req.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Username သို့မဟုတ် Password မှားယွင်းနေပါသည်။",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ဤအကောင့်ကို ပိတ်ထားပါသည်။",
        )

    token, expires_in = auth.create_access_token(user)
    crud.write_audit_log(
        db=db,
        actor=user,
        action="USER_LOGIN",
        target_type="user",
        target_id=user.id,
        details=f"Successful login by '{user.username}' ({user.role})",
    )
    db.commit()

    return schemas.TokenResponse(
        access_token=token,
        token_type="bearer",
        expires_in_seconds=expires_in,
        user=schemas.UserResponse.model_validate(user),
    )


@router.get("/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user


@router.get("/users", response_model=List[schemas.UserResponse])
def list_users(
    db: Session = Depends(get_db),
    _: models.User = Depends(auth.require_roles("admin")),
):
    return db.query(models.User).order_by(models.User.id.asc()).all()


@router.post("/users", response_model=schemas.UserResponse, status_code=status.HTTP_201_CREATED)
def create_user_account(
    req: schemas.UserCreateRequest,
    db: Session = Depends(get_db),
    current_admin: models.User = Depends(auth.require_roles("admin")),
):
    clean_username = req.username.strip()
    if not clean_username:
        raise HTTPException(status_code=400, detail="Username မှန်ကန်စွာ ဖြည့်သွင်းပါ။")

    existing = db.query(models.User).filter(models.User.username == clean_username).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"'{clean_username}' အကောင့် ရှိပြီးသားဖြစ်ပါသည်။")

    try:
        db_user = models.User(
            username=clean_username,
            password_hash=auth.hash_password(req.password),
            role=req.role,
            is_active=True,
        )
        db.add(db_user)
        db.flush()
        crud.write_audit_log(
            db=db,
            actor=current_admin,
            action="USER_CREATE",
            target_type="user",
            target_id=db_user.id,
            details=f"Created user '{db_user.username}' with role={db_user.role}",
        )
        db.commit()
        db.refresh(db_user)
        return db_user
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Username ထပ်နေသောကြောင့် ဖန်တီး၍မရပါ။")


@router.patch("/users/{user_id}/status", response_model=schemas.UserResponse)
def update_user_status(
    user_id: int,
    req: schemas.UserStatusUpdateRequest,
    db: Session = Depends(get_db),
    current_admin: models.User = Depends(auth.require_roles("admin")),
):
    target_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User အကောင့် ရှာမတွေ့ပါ။")

    if target_user.role == "admin" and target_user.is_active and not req.is_active:
        active_admins_count = (
            db.query(models.User)
            .filter(models.User.role == "admin", models.User.is_active.is_(True))
            .count()
        )
        if active_admins_count <= 1:
            raise HTTPException(
                status_code=400,
                detail="နောက်ဆုံးလက်ကျန် Active Admin အကောင့်ကို ပိတ်၍မရပါ။",
            )

    if target_user.id == current_admin.id and not req.is_active:
        raise HTTPException(
            status_code=400,
            detail="မိမိလက်ရှိ Login ဝင်ထားသော Admin အကောင့်ကို ကိုယ်တိုင် ပိတ်၍မရပါ။",
        )

    target_user.is_active = req.is_active
    crud.write_audit_log(
        db=db,
        actor=current_admin,
        action="USER_STATUS_UPDATE",
        target_type="user",
        target_id=target_user.id,
        details=f"Updated '{target_user.username}' active={req.is_active}",
    )
    db.commit()
    db.refresh(target_user)
    return target_user


@router.delete("/users/{user_id}", status_code=status.HTTP_200_OK)
def delete_user_account(
    user_id: int,
    db: Session = Depends(get_db),
    current_admin: models.User = Depends(auth.require_roles("admin")),
):
    target_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User အကောင့် ရှာမတွေ့ပါ။")

    if target_user.id == current_admin.id:
        raise HTTPException(
            status_code=400,
            detail="မိမိလက်ရှိ အသုံးပြုနေသော Admin အကောင့်ကို ဖျက်၍မရပါ။",
        )

    if target_user.role == "admin" and target_user.is_active:
        active_admins_count = (
            db.query(models.User)
            .filter(models.User.role == "admin", models.User.is_active.is_(True))
            .count()
        )
        if active_admins_count <= 1:
            raise HTTPException(
                status_code=400,
                detail="နောက်ဆုံးလက်ကျန် Active Admin အကောင့်ကို ဖျက်၍မရပါ။",
            )

    deleted_name = target_user.username
    deleted_role = target_user.role
    db.delete(target_user)
    crud.write_audit_log(
        db=db,
        actor=current_admin,
        action="USER_DELETE",
        target_type="user",
        target_id=user_id,
        details=f"Deleted user '{deleted_name}' ({deleted_role})",
    )
    db.commit()
    return {"message": f"'{deleted_name}' အကောင့်ကို ဖျက်သိမ်းပြီးပါပြီ။"}


@router.get("/audit-logs", response_model=List[schemas.AuditLogResponse])
def list_audit_logs(
    action: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    _: models.User = Depends(auth.require_roles("admin")),
):
    q = db.query(models.AuditLog)
    if action and action.strip():
        q = q.filter(models.AuditLog.action == action.strip())
    return q.order_by(models.AuditLog.id.desc()).limit(limit).all()