import { useState } from 'react'
import {NavLink} from 'react-router-dom'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import './NavigationBar.css'

function ProfileMenu({ onLogout }) {
    const [isOpen, setIsOpen] = useState(false)
    const navigate = useNavigate()

    return(
        <div className="profile-container">
            <button
                className="profile-button"
                type="button"
                aria-label="Profile"
                aria-expanded={isOpen}
                title="Profile"
                onClick={() => setIsOpen(!isOpen)}
            >
                <i className="fa-solid fa-circle-user" aria-hidden="true" />
            </button>
            {isOpen && (
                <div className="profile-menu">
                    <button type="button" onClick={() => { setIsOpen(false); navigate('/profile') }}>Edit profile</button>
                    <button type="button" onClick={onLogout}>Log out</button>
                </div>
            )}
        </div>
    )
}

function NavigationBar( {userType} ){

    const navClass = ({ isActive }) => {
        return isActive ? "active" : "";
    }

    const navigate = useNavigate();
    const { logout } = useAuth();

    async function handleLogout(){
        await logout();
        navigate("/", { replace: true });
    }

    return(
        <div className="icon-bar">
            {/*Navigation bar for user */}
            {userType === "user" && ( 
            <>
                <NavLink className={navClass} to="/user-dashboard">
                    <i className="fa fa-home" />
                    <span className="tooltip" >Dashboard</span>
                </NavLink>
                <NavLink className={navClass} to="/join-queue">
                    <i className="fa-solid fa-screwdriver-wrench" />
                    <span className="tooltip">Services</span>
                </NavLink>
                <NavLink className={navClass} to="/queue-status">
                    <i className="fa-solid fa-calendar" />
                    <span className="tooltip">Appointments</span>
                </NavLink>
                <NavLink className={navClass} to="/notifications">
                    <i className="fa-solid fa-bell" />
                    <span className="tooltip">Notifications</span>
                </NavLink>
                <NavLink className={navClass} to="/history">
                    <i className="fa-solid fa-timeline" />
                    <span className="tooltip">History</span>
                </NavLink>

                <ProfileMenu onLogout={handleLogout} />
                
            </>
            )}

            {/*Navigation bar for admin */}
            {userType === "admin" && ( 
            <>
                <NavLink className={navClass} to="/admin-dashboard">
                    <i className="fa fa-home" />
                    <span className="tooltip" >Dashboard</span>
                </NavLink>
                <NavLink className={navClass} to="/service-management">
                    <i className="fa-solid fa-screwdriver-wrench" />
                    <span className="tooltip">Services</span>
                </NavLink>
                <NavLink className={navClass} to="/queue-management">
                    <i className="fa-solid fa-calendar" />
                    <span className="tooltip">Appointments</span>
                </NavLink>
                <NavLink className={navClass} to="/reports">
                    <i className="fa-solid fa-chart-line" />
                    <span className="tooltip">Reports</span>
                </NavLink>
                
                <ProfileMenu onLogout={handleLogout} />
            </>
            )}
        </div>
    )
}

export default NavigationBar
