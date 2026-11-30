import { useEffect, useState } from 'react';
import UsersTable from './components/UsersTable/UsersTable';
import userService from '../../../services/userServices';
import './Users.css';
import { message } from 'antd';
import CustomModal from '../../../components/CustomModal/CustomModal';
import UserInfo from './components/UserInfo/UserInfo';
import { ShowLoading, HideLoading } from '../../../redux/loaderSlice';
import { useDispatch } from 'react-redux';

const Users = () => {
    const [users, setUsers] = useState([]);
    const [isOpenModal, setIsOpenModal] = useState(false);
    const [selectedUser, setSelectedUser] = useState(null);
    const [search, setSearch] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [filter, setFilter] = useState("all");

    const PAGE_LIMIT = 5;

    const dispatch = useDispatch();

    const fetchUsers = async (page = 1) => {
        try {
            dispatch(ShowLoading());
            const res = await userService.getAllUsers(
                page,
                PAGE_LIMIT,
                search,
                filter
            );

            setUsers(res.users || []);
            setCurrentPage(res.currentPage || 1);
            setTotalPages(res.totalPages || 1);
        } catch (error) {
            message.error(
                error?.response?.data?.error ||
                "Something went wrong!"
            );
        } finally {
            dispatch(HideLoading());
        }
    };

    useEffect(() => {
        fetchUsers(currentPage);
    }, [currentPage, search, filter]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setSearch(searchInput);
            setCurrentPage(1);
        }, 500);

        return () => clearTimeout(timer);
    }, [searchInput]);

    // A new filter starts from the first page; the server pages the filtered list.
    const handleFilterChange = (e) => {
        setFilter(e.target.value);
        setCurrentPage(1);
    };

    const handleClickEdit = (user) => {
        setSelectedUser(user);
        setIsOpenModal(true);
    };

    const handleClickCloseModal = () => {
        setIsOpenModal(false);
        setSelectedUser(null);
    };

    return (
        <div className="users-page">

            <div className="users-toolbar">
                <div className="users-filter">
                    <select
                        className="global-select"
                        value={filter}
                        onChange={handleFilterChange}
                    >
                        <option value="all">All</option>
                        <option value="demo">Demo</option>
                    </select>
                </div>

                <div className="search-container">
                    <input
                        type="text"
                        placeholder="Search by name or email"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                    />
                </div>
            </div>

            <UsersTable
                users={users}
                onEdit={handleClickEdit}
            />

            <CustomModal
                isOpen={isOpenModal}
                onRequestClose={handleClickCloseModal}
                contentLabel="User Info"
            >
                <UserInfo
                    user={selectedUser}
                    fetchUsers={() => fetchUsers(currentPage)}
                />
            </CustomModal>
            {totalPages > 1 && (
                <div className="pagination-controls">
                    <button
                        className="btn"
                        onClick={() =>
                            setCurrentPage(prev => Math.max(prev - 1, 1))
                        }
                        disabled={currentPage === 1}
                    >
                        Previous
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(page =>
                            page === 1 ||
                            page === totalPages ||
                            Math.abs(currentPage - page) <= 2
                        )
                        .reduce((acc, page, idx, arr) => {
                            if (idx > 0 && page - arr[idx - 1] > 1) {
                                acc.push("ellipsis");
                            }
                            acc.push(page);
                            return acc;
                        }, [])
                        .map((item, idx) =>
                            item === "ellipsis" ? (
                                <span key={`ellipsis-${idx}`} className="ellipsis">...</span>
                            ) : (
                                <button
                                    key={item}
                                    className={`manage-btn page-btn ${currentPage === item ? "active" : ""}`}
                                    onClick={() => setCurrentPage(item)}
                                >
                                    {item}
                                </button>
                            )
                        )}

                    <button
                        className="btn"
                        onClick={() =>
                            setCurrentPage(prev => Math.min(prev + 1, totalPages))
                        }
                        disabled={currentPage === totalPages}
                    >
                        Next
                    </button>
                </div>
            )}
        </div>
    );

};

export default Users;